import { TRPCError } from '@trpc/server'
import z from 'zod'

import { dayjs } from '@codeanker/helpers'

import prisma from '../../prisma.js'
import { defineProtectedMutateProcedure, defineProtectedQueryProcedure } from '../../types/defineProcedure.js'
import logActivity from '../../util/activity.js'
import { heute, requireVeranstaltung } from '../../util/zugriff.js'
import { tagSchema } from '../veranstaltung/veranstaltung.schema.js'
import { buche, bucheGegen, sicherePosten } from './buchen.js'
import { stueckSchema } from './kasse.js'
import { centSchema } from './plan.js'
import { kioskEinnahmen, zaehleGeld } from './rechnen.js'

const inputSchema = z.strictObject({ veranstaltungId: z.string().uuid() })
const stueckzahl = z.number().int().min(0).max(1_000_000)

/** Artikel, Tagesabschlüsse und was auf den Posten Kiosk gebucht ist */
export const kioskGetProcedure = defineProtectedQueryProcedure({
  key: 'kiosk',
  recht: 'kiosk.ansehen',
  inputSchema,
  async handler({ ctx, input: { veranstaltungId } }) {
    requireVeranstaltung(ctx, 'kiosk.ansehen', veranstaltungId)
    const [veranstaltung, artikel, abschluesse, finanzplan, posten] = await Promise.all([
      prisma.veranstaltung.findUniqueOrThrow({
        where: { id: veranstaltungId },
        select: { name: true, beginn: true, ende: true },
      }),
      prisma.kioskartikel.findMany({
        where: { veranstaltungId },
        orderBy: [{ position: 'asc' }, { id: 'asc' }],
        select: { id: true, name: true, einkauf: true, preis: true, gekauft: true, rest: true },
      }),
      prisma.kioskabschluss.findMany({
        where: { veranstaltungId, buchung: { gegenbuchung: null } },
        orderBy: [{ datum: 'asc' }, { createdAt: 'asc' }],
        select: { id: true, datum: true, einnahmen: true, gezaehlt: true, ausKasse: true, wechselgeld: true, gezaehltMit: true },
      }),
      prisma.finanzplan.findUnique({ where: { veranstaltungId }, select: { kioskWechselgeld: true } }),
      prisma.finanzposten.findUnique({
        where: { veranstaltungId_zweck: { veranstaltungId, zweck: 'KIOSK' } },
        select: { id: true, planAusgaben: true, planEinnahmen: true },
      }),
    ])
    const { _sum } = await prisma.finanzbuchung.aggregate({
      where: { veranstaltungId, stand: 'GEBUCHT', richtung: 'AUSGABE', postenId: posten?.id ?? '' },
      _sum: { betrag: true },
    })
    return {
      veranstaltungId,
      veranstaltung,
      artikel,
      abschluesse,
      wechselgeld: finanzplan?.kioskWechselgeld ?? 0,
      eingekauft: _sum.betrag ?? 0,
      geplant: posten && posten.planEinnahmen - posten.planAusgaben,
    }
  },
})

/** Speichert die Artikelliste, auch den gezählten Rest am Ende */
export const kioskArtikelPatchProcedure = defineProtectedMutateProcedure({
  key: 'kioskArtikelPatch',
  recht: 'kiosk.bearbeiten',
  inputSchema: inputSchema.extend({
    artikel: z
      .array(
        z.strictObject({
          id: z.string().uuid().optional(),
          name: z.string().trim().min(1).max(100),
          einkauf: centSchema,
          preis: centSchema,
          gekauft: stueckzahl,
          rest: stueckzahl.nullable(),
        })
      )
      .max(200),
  }),
  async handler({ ctx, input: { veranstaltungId, artikel } }) {
    requireVeranstaltung(ctx, 'kiosk.bearbeiten', veranstaltungId)
    if (new Set(artikel.map(({ name }) => name.toLowerCase())).size < artikel.length) {
      throw new TRPCError({ code: 'BAD_REQUEST', message: 'Zwei Artikel heißen gleich.' })
    }
    const zuViel = artikel.find(({ gekauft, rest }) => rest !== null && rest > gekauft)
    if (zuViel) {
      throw new TRPCError({ code: 'BAD_REQUEST', message: `Von „${zuViel.name}“ ist mehr übrig, als gekauft wurde.` })
    }
    await prisma.$transaction(async (tx) => {
      const behalten = artikel.flatMap(({ id }) => id ?? [])
      await tx.kioskartikel.deleteMany({ where: { veranstaltungId, id: { notIn: behalten } } })
      // Erst freie Namen vergeben, damit zwei Artikel ihre Namen tauschen können
      for (const id of behalten) await tx.kioskartikel.update({ where: { id, veranstaltungId }, data: { name: id } })
      for (const [position, { id, ...daten }] of artikel.entries()) {
        if (id) await tx.kioskartikel.update({ where: { id, veranstaltungId }, data: { ...daten, position } })
        else await tx.kioskartikel.create({ data: { ...daten, position, veranstaltungId } })
      }
    })
  },
})

/** Schließt einen Tag ab und bucht die Einnahmen in die Barkasse */
export const kioskAbschliessenProcedure = defineProtectedMutateProcedure({
  key: 'kioskAbschliessen',
  recht: 'kiosk.bearbeiten',
  inputSchema: inputSchema.extend({
    datum: tagSchema,
    stueck: stueckSchema,
    ausKasse: centSchema,
    wechselgeld: centSchema,
    gezaehltMit: z.string().trim().min(1).max(100),
  }),
  async handler({ ctx, input }) {
    const { veranstaltungId, datum, wechselgeld } = input
    requireVeranstaltung(ctx, 'kiosk.bearbeiten', veranstaltungId)
    if (datum > heute()) throw new TRPCError({ code: 'BAD_REQUEST', message: 'Der Tag liegt in der Zukunft.' })
    const gezaehlt = zaehleGeld(input.stueck)
    const einnahmen = kioskEinnahmen({ ...input, gezaehlt })
    if (einnahmen < 0) {
      throw new TRPCError({ code: 'BAD_REQUEST', message: 'In der Kasse liegt weniger als das Wechselgeld.' })
    }
    await prisma.$transaction(async (tx) => {
      const { id: postenId } = await sicherePosten(tx, veranstaltungId, 'KIOSK')
      const buchung = await buche(tx, {
        veranstaltungId,
        datum,
        betreff: `Kiosk, ${dayjs(datum).format('dddd')}`,
        gegenueber: 'Kiosk',
        richtung: 'EINNAHME',
        betrag: einnahmen,
        zahlweg: 'KASSE',
        postenId,
        createdById: ctx.accountId,
      })
      // Die Buchung sperrt die Veranstaltung. Erst danach ist sicher, dass niemand gleichzeitig denselben Tag abschließt.
      const vorhanden = await tx.kioskabschluss.count({
        where: { veranstaltungId, datum, buchung: { gegenbuchung: null } },
      })
      if (vorhanden > 0) throw new TRPCError({ code: 'BAD_REQUEST', message: 'Dieser Tag ist schon abgeschlossen.' })
      await tx.kioskabschluss.create({
        data: { ...input, gezaehlt, einnahmen, createdById: ctx.accountId, buchungId: buchung.id },
      })
      await tx.finanzplan.upsert({
        where: { veranstaltungId },
        create: { veranstaltungId, kioskWechselgeld: wechselgeld },
        update: { kioskWechselgeld: wechselgeld },
      })
    })
    await logActivity({
      type: 'CREATE',
      description: `Kiosk am ${dayjs(datum).format('DD.MM.YYYY')} abgeschlossen`,
      subjectType: 'veranstaltung',
      subjectId: veranstaltungId,
      causerId: ctx.accountId,
    })
  },
})

/** Nimmt einen Abschluss zurück, damit der Tag neu gezählt werden kann. Im Kassenbuch steht dann eine Gegenbuchung. */
export const kioskAbschlussZuruecknehmenProcedure = defineProtectedMutateProcedure({
  key: 'kioskAbschlussZuruecknehmen',
  recht: 'kiosk.bearbeiten',
  inputSchema: inputSchema.extend({ id: z.string().uuid() }),
  async handler({ ctx, input: { veranstaltungId, id } }) {
    requireVeranstaltung(ctx, 'kiosk.bearbeiten', veranstaltungId)
    const { buchungId } = await prisma.kioskabschluss.findFirstOrThrow({ where: { id, veranstaltungId } })
    if (buchungId === null) throw new TRPCError({ code: 'NOT_FOUND' })
    await prisma.$transaction((tx) => bucheGegen(tx, buchungId, { accountId: ctx.accountId, datum: heute() }))
    await logActivity({
      type: 'UPDATE',
      description: 'Tagesabschluss des Kiosks zurückgenommen',
      subjectType: 'veranstaltung',
      subjectId: veranstaltungId,
      causerId: ctx.accountId,
    })
  },
})
