import { Rechnungsempfaenger, type Laufposition } from '@prisma/client'
import { TRPCError } from '@trpc/server'
import z from 'zod'

import { formatCent } from '@codeanker/helpers'

import prisma from '../../prisma.js'
import { defineProtectedMutateProcedure, defineProtectedQueryProcedure } from '../../types/defineProcedure.js'
import logActivity from '../../util/activity.js'
import { heute, requireVeranstaltung, type Actor } from '../../util/zugriff.js'
import { sperreKasse } from '../finanzen/buchen.js'
import { accountName, personName } from '../finanzen/laden.js'
import { centSchema } from '../finanzen/plan.js'
import { tagSchema } from '../veranstaltung/veranstaltung.schema.js'
import { rechnungszeilen, type Exportposition } from './export.js'
import { berechneLauf } from './laden.js'
import { fasseZusammen, zusammen } from './rechnen.js'

const veranstaltungId = z.string().uuid()
const id = z.string().uuid()

/** Der Lauf, sofern der Account in seiner Veranstaltung das Recht hat */
async function requireLauf(
  actor: Actor,
  recht: 'finanzen.ansehen' | 'finanzen.bearbeiten' | 'finanzen.festschreiben',
  laufId: string
) {
  const lauf = await prisma.abrechnungslauf.findUnique({
    where: { id: laufId },
    include: { createdBy: accountName, festgeschriebenVon: accountName, veranstaltung: { select: { name: true } } },
  })
  if (lauf === null) throw new TRPCError({ code: 'NOT_FOUND' })
  requireVeranstaltung(actor, recht, lauf.veranstaltungId)
  return lauf
}

const gesperrt = () =>
  new TRPCError({ code: 'BAD_REQUEST', message: 'Dieser Lauf ist festgeschrieben und lässt sich nicht mehr ändern.' })

async function requireEntwurf(actor: Actor, recht: 'finanzen.bearbeiten' | 'finanzen.festschreiben', laufId: string) {
  const lauf = await requireLauf(actor, recht, laufId)
  if (lauf.stand !== 'ENTWURF') throw gesperrt()
  return lauf
}

const notiere = (causerId: string, subjectId: string, description: string) =>
  logActivity({ type: 'UPDATE', description, subjectType: 'veranstaltung', subjectId, causerId })

/** Alle Läufe mit ihren Beträgen je Gliederung */
export const abrechnungListProcedure = defineProtectedQueryProcedure({
  key: 'list',
  recht: 'finanzen.ansehen',
  inputSchema: z.strictObject({ veranstaltungId }),
  async handler({ ctx, input: { veranstaltungId } }) {
    requireVeranstaltung(ctx, 'finanzen.ansehen', veranstaltungId)
    const laeufe = await prisma.abrechnungslauf.findMany({
      where: { veranstaltungId },
      orderBy: { nummer: 'asc' },
      include: { positionen: true },
    })
    const entwurf = laeufe.some(({ stand }) => stand === 'ENTWURF') ? await berechneLauf(veranstaltungId) : null
    const gliederungen = new Map<
      string,
      {
        edv: string
        name: string
        personen: number
        beitraege: number
        tshirtStueck: number
        tshirts: number
        jeLauf: Record<string, number>
        arten: string[]
      }
    >()
    const zeilen = laeufe.map(({ positionen: gespeicherte, ...lauf }) => {
      const positionen: Omit<Laufposition, 'id' | 'laufId'>[] = lauf.stand === 'ENTWURF' ? (entwurf?.positionen ?? []) : gespeicherte
      for (const position of positionen) {
        const zeile = gliederungen.get(position.gliederungEdv) ?? {
          edv: position.gliederungEdv,
          name: position.gliederungName,
          personen: 0,
          beitraege: 0,
          tshirtStueck: 0,
          tshirts: 0,
          jeLauf: {},
          arten: [],
        }
        if (lauf.nummer === 1) {
          zeile.personen += 1
          zeile.beitraege += position.beitrag + position.storno
          zeile.tshirtStueck += position.tshirtStueck
          zeile.tshirts += position.tshirt
        }
        zeile.jeLauf[lauf.id] = (zeile.jeLauf[lauf.id] ?? 0) + zusammen(position)
        if (!zeile.arten.includes(position.art)) zeile.arten.push(position.art)
        gliederungen.set(position.gliederungEdv, zeile)
      }
      const zahl = (art: string) => positionen.filter((position) => position.art === art).length
      return {
        id: lauf.id,
        nummer: lauf.nummer,
        stand: lauf.stand,
        datum: lauf.rechnungsdatum,
        exportiertAm: lauf.exportiertAm,
        gliederungen: new Set(positionen.map(({ gliederungEdv }) => gliederungEdv)).size,
        betrag: positionen.reduce((n, position) => n + zusammen(position), 0),
        storno: positionen.reduce((n, { storno }) => n + storno, 0),
        anmeldungen: zahl('ANMELDUNG'),
        nachmeldungen: zahl('NACHMELDUNG'),
        abmeldungen: zahl('ABMELDUNG'),
        korrekturen: zahl('KORREKTUR'),
      }
    })
    return {
      laeufe: zeilen,
      gliederungen: Array.from(gliederungen.values()).sort((a, b) => a.name.localeCompare(b.name, 'de', { numeric: true })),
    }
  },
})

/** Ein Lauf mit allen Personen, beim Entwurf frisch gerechnet */
export const abrechnungGetProcedure = defineProtectedQueryProcedure({
  key: 'get',
  recht: 'finanzen.ansehen',
  inputSchema: z.strictObject({ id }),
  async handler({ ctx, input: { id } }) {
    const lauf = await requireLauf(ctx, 'finanzen.ansehen', id)
    const { veranstaltungId } = lauf
    const [vorige, regeln] = await Promise.all([
      prisma.abrechnungslauf.findFirst({
        where: { veranstaltungId, nummer: { lt: lauf.nummer } },
        orderBy: { nummer: 'desc' },
        select: { nummer: true, rechnungsdatum: true },
      }),
      prisma.veranstaltung.findUniqueOrThrow({ where: { id: veranstaltungId }, select: { stornoBegruendung: true } }),
    ])
    const entwurf = lauf.stand === 'ENTWURF' ? await berechneLauf(veranstaltungId) : null
    const positionen: (Exportposition & Pick<Laufposition, 'art' | 'datum' | 'regel' | 'abweichend' | 'begruendung' | 'tshirtStueck'>)[] =
      entwurf?.positionen ?? (await prisma.laufposition.findMany({ where: { laufId: id }, orderBy: { id: 'asc' } }))
    const { createdBy, festgeschriebenVon, veranstaltung, ...rest } = lauf
    const zeilen = rechnungszeilen(lauf, veranstaltung.name, positionen)
    return {
      ...rest,
      veranstaltung: veranstaltung.name,
      von: createdBy && personName(createdBy.person),
      festgeschriebenVon: festgeschriebenVon && personName(festgeschriebenVon.person),
      vorige,
      begruendungNoetig: regeln.stornoBegruendung,
      positionen: positionen.map((position) => ({
        anmeldungId: position.anmeldungId,
        person: position.person,
        gliederungEdv: position.gliederungEdv,
        gliederungName: position.gliederungName,
        /** Ohne Adresse landet die Rechnung im Rechnungsprogramm ohne Empfänger-Email */
        ohneEmail: (lauf.empfaenger === 'GLIEDERUNG' ? position.gliederungEmail : position.email) === null,
        art: position.art,
        datum: position.datum,
        regel: position.regel,
        beitrag: position.beitrag,
        storno: position.storno,
        tshirt: position.tshirt,
        abweichend: position.abweichend,
        begruendung: position.begruendung,
        /** Nur im Entwurf, danach steht der Betrag fest */
        aenderbar: (position.anmeldungId && entwurf?.anzeige.get(position.anmeldungId)) || null,
      })),
      summen: fasseZusammen(
        positionen.map((position) => ({
          ...position,
          gruppe: lauf.empfaenger === 'GLIEDERUNG' ? position.gliederungEdv : (position.anmeldungId ?? position.person),
        }))
      ),
      vorschau: { zeilen: zeilen.slice(0, 10), anzahl: zeilen.length },
    }
  },
})

export const abrechnungAnlegenProcedure = defineProtectedMutateProcedure({
  key: 'anlegen',
  recht: 'finanzen.bearbeiten',
  inputSchema: z.strictObject({ veranstaltungId }),
  async handler({ ctx, input: { veranstaltungId } }) {
    requireVeranstaltung(ctx, 'finanzen.bearbeiten', veranstaltungId)
    const { id, nummer } = await prisma.$transaction(async (tx) => {
      await sperreKasse(tx, veranstaltungId)
      const letzter = await tx.abrechnungslauf.findFirst({ where: { veranstaltungId }, orderBy: { nummer: 'desc' } })
      if (letzter?.stand === 'ENTWURF') {
        throw new TRPCError({ code: 'BAD_REQUEST', message: `Der ${letzter.nummer}. Lauf ist noch ein Entwurf.` })
      }
      return tx.abrechnungslauf.create({
        data: {
          veranstaltungId,
          nummer: (letzter?.nummer ?? 0) + 1,
          rechnungsdatum: heute(),
          createdById: ctx.accountId,
          // Die Angaben für das Rechnungsprogramm bleiben meist gleich
          empfaenger: letzter?.empfaenger,
          zahlungsziel: letzter?.zahlungsziel,
          buchhaltungskonto: letzter?.buchhaltungskonto,
          kostenstelle: letzter?.kostenstelle,
        },
      })
    })
    await notiere(ctx.accountId, veranstaltungId, `${nummer}. Abrechnungslauf angelegt`)
    return { id }
  },
})

/** Angaben für den Export, nur im Entwurf */
export const abrechnungAngabenPatchProcedure = defineProtectedMutateProcedure({
  key: 'angabenPatch',
  recht: 'finanzen.bearbeiten',
  inputSchema: z.strictObject({
    id,
    empfaenger: z.nativeEnum(Rechnungsempfaenger),
    rechnungsdatum: tagSchema,
    zahlungsziel: z.number().int().min(0).max(365),
    buchhaltungskonto: z.string().trim().max(20),
    kostenstelle: z.string().trim().max(20),
  }),
  async handler({ ctx, input: { id, buchhaltungskonto, kostenstelle, ...daten } }) {
    await requireEntwurf(ctx, 'finanzen.bearbeiten', id)
    const { count } = await prisma.abrechnungslauf.updateMany({
      where: { id, stand: 'ENTWURF' },
      data: { ...daten, buchhaltungskonto: buchhaltungskonto || null, kostenstelle: kostenstelle || null },
    })
    if (count === 0) throw gesperrt()
  },
})

/** Ändert Beitrag oder Storno einer Person. Der Wert steht an der Anmeldung und gilt auch für spätere Läufe. */
export const abrechnungBetragPatchProcedure = defineProtectedMutateProcedure({
  key: 'betragPatch',
  recht: 'finanzen.bearbeiten',
  inputSchema: z.strictObject({
    id,
    anmeldungId: z.string().uuid(),
    /** `null` stellt die Regel wieder her */
    betrag: centSchema.nullable(),
    begruendung: z.string().trim().max(500),
  }),
  async handler({ ctx, input: { id, anmeldungId, betrag, begruendung } }) {
    const { veranstaltungId, nummer } = await requireEntwurf(ctx, 'finanzen.bearbeiten', id)
    const anmeldung = await prisma.anmeldung.findFirst({
      where: { id: anmeldungId, unterveranstaltung: { veranstaltungId } },
      select: {
        status: true,
        abgemeldetAm: true,
        person: { select: { firstname: true, lastname: true } },
        unterveranstaltung: { select: { veranstaltung: { select: { stornoBegruendung: true } } } },
      },
    })
    if (anmeldung === null) throw new TRPCError({ code: 'NOT_FOUND' })
    const abgemeldet = anmeldung.status === 'STORNIERT' && anmeldung.abgemeldetAm !== null
    if (!abgemeldet && anmeldung.status !== 'BESTAETIGT') {
      throw new TRPCError({ code: 'BAD_REQUEST', message: 'Für diese Anmeldung fällt kein Beitrag an.' })
    }
    if (betrag !== null && begruendung === '' && anmeldung.unterveranstaltung.veranstaltung.stornoBegruendung) {
      throw new TRPCError({ code: 'BAD_REQUEST', message: 'Begründe, warum der Betrag abweicht.' })
    }
    await prisma.anmeldung.update({
      where: { id: anmeldungId },
      data: {
        [abgemeldet ? 'stornoAbweichend' : 'beitragAbweichend']: betrag,
        abweichungBegruendung: betrag === null ? null : begruendung || null,
      },
    })
    await logActivity({
      type: 'UPDATE',
      description: `${abgemeldet ? 'Storno' : 'Beitrag'} im ${nummer}. Abrechnungslauf ${betrag === null ? 'nach Regel' : `auf ${formatCent(betrag)}`} gesetzt`,
      subjectType: 'anmeldung',
      subjectId: anmeldungId,
      causerId: ctx.accountId,
    })
  },
})

/** Personen, deren abgerechneter Betrag sich noch ändern lässt */
export const abrechnungPersonenProcedure = defineProtectedQueryProcedure({
  key: 'personen',
  recht: 'finanzen.bearbeiten',
  inputSchema: z.strictObject({ veranstaltungId }),
  async handler({ ctx, input: { veranstaltungId } }) {
    requireVeranstaltung(ctx, 'finanzen.bearbeiten', veranstaltungId)
    const anmeldungen = await prisma.anmeldung.findMany({
      where: {
        unterveranstaltung: { veranstaltungId },
        OR: [{ status: 'BESTAETIGT' }, { status: 'STORNIERT', abgemeldetAm: { not: null } }],
      },
      orderBy: [{ person: { lastname: 'asc' } }, { person: { firstname: 'asc' } }, { id: 'asc' }],
      select: {
        id: true,
        person: { select: { firstname: true, lastname: true } },
        unterveranstaltung: { select: { gliederung: { select: { name: true } } } },
      },
    })
    return anmeldungen.map(({ id, person, unterveranstaltung }) => ({
      id,
      name: personName(person),
      gliederung: unterveranstaltung.gliederung.name,
    }))
  },
})

export const abrechnungVerwerfenProcedure = defineProtectedMutateProcedure({
  key: 'verwerfen',
  recht: 'finanzen.bearbeiten',
  inputSchema: z.strictObject({ id }),
  async handler({ ctx, input: { id } }) {
    const { veranstaltungId, nummer } = await requireEntwurf(ctx, 'finanzen.bearbeiten', id)
    const { count } = await prisma.abrechnungslauf.deleteMany({ where: { id, stand: 'ENTWURF' } })
    if (count === 0) throw gesperrt()
    await notiere(ctx.accountId, veranstaltungId, `Entwurf des ${nummer}. Abrechnungslaufs verworfen`)
  },
})

/** Hält alle Beträge fest. Danach gibt es keinen Weg mehr, den Lauf zu ändern. */
export const abrechnungFestschreibenProcedure = defineProtectedMutateProcedure({
  key: 'festschreiben',
  recht: 'finanzen.festschreiben',
  inputSchema: z.strictObject({
    id,
    /** Ergebnis, das die Person beim Bestätigen gesehen hat */
    betrag: z.number().int(),
  }),
  async handler({ ctx, input: { id, betrag } }) {
    const { veranstaltungId, nummer } = await requireEntwurf(ctx, 'finanzen.festschreiben', id)
    await prisma.$transaction(
      async (tx) => {
        const { count } = await tx.abrechnungslauf.updateMany({
          where: { id, stand: 'ENTWURF' },
          data: { stand: 'FESTGESCHRIEBEN', festgeschriebenAm: new Date(), festgeschriebenVonId: ctx.accountId },
        })
        if (count === 0) throw gesperrt()
        const { positionen, ergebnis } = await berechneLauf(veranstaltungId, tx)
        if (positionen.length === 0) {
          throw new TRPCError({ code: 'BAD_REQUEST', message: 'In diesem Lauf steht niemand.' })
        }
        if (ergebnis !== betrag) {
          throw new TRPCError({ code: 'CONFLICT', message: 'Inzwischen haben sich Beträge geändert. Prüfe den Lauf noch einmal.' })
        }
        await tx.laufposition.createMany({
          data: positionen.map((position) => ({ ...position, laufId: id })),
        })
      },
      { timeout: 30_000 }
    )
    await notiere(ctx.accountId, veranstaltungId, `${nummer}. Abrechnungslauf festgeschrieben, ${formatCent(betrag)}`)
  },
})
