import type { TshirtBuchungArt } from '@prisma/client'
import { TRPCError } from '@trpc/server'
import z from 'zod'

import prisma from '../../prisma.js'
import { defineProtectedMutateProcedure } from '../../types/defineProcedure.js'
import logActivity from '../../util/activity.js'
import { heute, requireVeranstaltung, type Actor } from '../../util/zugriff.js'
import { tagSchema } from '../veranstaltung/veranstaltung.schema.js'
import { buche, bucheGegen, sicherePosten } from '../finanzen/buchen.js'
import { ladeTshirts } from './laden.js'
import { rechneBestand, summe, type Mengen } from './rechnen.js'

const recht = 'tshirts.bearbeiten'
const veranstaltungId = z.string().uuid()
const mengenSchema = z.record(z.string().uuid(), z.number().int().min(0).max(10_000))

async function requireTshirts(actor: Actor, id: string) {
  requireVeranstaltung(actor, recht, id)
  const tshirts = await ladeTshirts(id)
  if (tshirts === null) throw new TRPCError({ code: 'NOT_FOUND', message: 'Hier gibt es keine T-Shirts.' })
  return tshirts
}

function requireGroessen({ groessen }: { groessen: { id: string }[] }, mengen: Mengen) {
  if (Object.keys(mengen).some((id) => !groessen.some((groesse) => groesse.id === id))) {
    throw new TRPCError({ code: 'BAD_REQUEST', message: 'Eine Größe gehört nicht zu dieser Veranstaltung.' })
  }
}

const postenAus = (mengen: Mengen) =>
  Object.entries(mengen)
    .filter(([, menge]) => menge !== 0)
    .map(([groesseId, menge]) => ({ groesseId, menge }))

const texte: Record<TshirtBuchungArt, string> = {
  BESTELLUNG: 'T-Shirts bestellt',
  AUSGABE: 'T-Shirts ausgegeben',
  VERKAUF: 'T-Shirts verkauft',
  ZAEHLUNG: 'Bestand der T-Shirts gezählt',
}

const notiere = (art: TshirtBuchungArt, id: string, causerId: string) =>
  logActivity({ type: 'CREATE', description: texte[art], subjectType: 'veranstaltung', subjectId: id, causerId })

/** Stück für den freien Verkauf, die zusätzlich bestellt werden */
export const tshirtReserveProcedure = defineProtectedMutateProcedure({
  key: 'reserve',
  recht,
  inputSchema: z.strictObject({
    veranstaltungId,
    groesseId: z.string().uuid(),
    reserve: z.number().int().min(0).max(10_000),
  }),
  async handler({ ctx, input }) {
    requireGroessen(await requireTshirts(ctx, input.veranstaltungId), { [input.groesseId]: input.reserve })
    await prisma.tshirtGroesse.update({ where: { id: input.groesseId }, data: { reserve: input.reserve } })
  },
})

/** Wo bestellt wird und bis wann die T-Shirts da sein müssen */
export const tshirtDruckereiProcedure = defineProtectedMutateProcedure({
  key: 'druckerei',
  recht,
  inputSchema: z.strictObject({
    veranstaltungId,
    druckerei: z.string().trim().max(200),
    lieferungBis: tagSchema.nullable(),
  }),
  async handler({ ctx, input: { druckerei, lieferungBis, ...input } }) {
    await requireTshirts(ctx, input.veranstaltungId)
    await prisma.tshirtAngebot.update({
      where: input,
      data: { druckerei: druckerei || null, lieferungBis },
    })
  },
})

/** Trägt eine Bestellung ein oder ändert sie. Die Menge kommt zum Bestand dazu. */
export const tshirtBestellungProcedure = defineProtectedMutateProcedure({
  key: 'bestellung',
  recht,
  inputSchema: z.strictObject({
    veranstaltungId,
    id: z.string().uuid().optional(),
    druckerei: z.string().trim().max(200),
    /** Preis zusammen in Cent */
    betrag: z.number().int().min(0).max(100_000_000).nullable(),
    datum: tagSchema,
    geliefertAm: tagSchema.nullable(),
    mengen: mengenSchema,
  }),
  async handler({ ctx, input: { veranstaltungId, id, mengen, druckerei, ...daten } }) {
    const tshirts = await requireTshirts(ctx, veranstaltungId)
    requireGroessen(tshirts, mengen)
    if (summe(mengen) === 0) throw new TRPCError({ code: 'BAD_REQUEST', message: 'Trage mindestens ein T-Shirt ein.' })
    if (daten.geliefertAm !== null && daten.geliefertAm < daten.datum) {
      throw new TRPCError({ code: 'BAD_REQUEST', message: 'Die Lieferung liegt vor der Bestellung.' })
    }
    if (id && !tshirts.buchungen.some((buchung) => buchung.id === id && buchung.art === 'BESTELLUNG')) {
      throw new TRPCError({ code: 'NOT_FOUND' })
    }
    const data = { ...daten, druckerei: druckerei || null }
    await prisma.$transaction(async (tx) => {
      if (id) {
        await tx.tshirtPosten.deleteMany({ where: { buchungId: id } })
        await tx.tshirtBuchung.update({ where: { id }, data: { ...data, posten: { create: postenAus(mengen) } } })
      } else {
        await tx.tshirtBuchung.create({
          data: {
            ...data,
            art: 'BESTELLUNG',
            veranstaltungId,
            createdById: ctx.accountId,
            posten: { create: postenAus(mengen) },
          },
        })
      }
    })
    await notiere('BESTELLUNG', veranstaltungId, ctx.accountId)
  },
})

/** Hakt eine Gruppe ab oder nimmt den Haken zurück. Ausgegeben wird, was ihre Personen bestellt haben. */
export const tshirtAusgabeProcedure = defineProtectedMutateProcedure({
  key: 'ausgabe',
  recht,
  inputSchema: z.strictObject({ veranstaltungId, gruppeId: z.string().uuid(), ausgegeben: z.boolean() }),
  async handler({ ctx, input: { veranstaltungId, gruppeId, ausgegeben } }) {
    const { gruppen, buchungen } = await requireTshirts(ctx, veranstaltungId)
    const gruppe = gruppen.find(({ id }) => id === gruppeId)
    if (gruppe === undefined) throw new TRPCError({ code: 'NOT_FOUND' })
    if (!ausgegeben) {
      await prisma.tshirtBuchung.deleteMany({
        where: { veranstaltungId, art: 'AUSGABE', unterveranstaltungId: gruppeId },
      })
      return
    }
    if (buchungen.some((buchung) => buchung.art === 'AUSGABE' && buchung.gruppeId === gruppeId)) return
    await prisma.tshirtBuchung.create({
      data: {
        art: 'AUSGABE',
        datum: heute(),
        veranstaltungId,
        unterveranstaltungId: gruppeId,
        createdById: ctx.accountId,
        posten: { create: postenAus(gruppe.mengen) },
      },
    })
    await notiere('AUSGABE', veranstaltungId, ctx.accountId)
  },
})

/** Freier Verkauf vor Ort zum eingestellten Preis, bar in die Kasse. Verkauft wird nur, was niemand vorbestellt hat. */
export const tshirtVerkaufProcedure = defineProtectedMutateProcedure({
  key: 'verkauf',
  recht,
  inputSchema: z.strictObject({ veranstaltungId, datum: tagSchema, mengen: mengenSchema }),
  async handler({ ctx, input: { veranstaltungId, datum, mengen } }) {
    const tshirts = await requireTshirts(ctx, veranstaltungId)
    requireGroessen(tshirts, mengen)
    const stueck = summe(mengen)
    if (stueck === 0) throw new TRPCError({ code: 'BAD_REQUEST', message: 'Trage mindestens ein T-Shirt ein.' })
    for (const { groesse, frei } of rechneBestand(tshirts.groessen, tshirts.gruppen, tshirts.buchungen)) {
      if ((mengen[groesse.id] ?? 0) > frei) {
        throw new TRPCError({ code: 'BAD_REQUEST', message: `In ${groesse.name} sind nur noch ${frei} T-Shirts frei.` })
      }
    }
    const betrag = stueck * tshirts.angebot.preisVorOrt
    await prisma.$transaction(async (tx) => {
      const einnahme =
        betrag > 0
          ? await buche(tx, {
              veranstaltungId,
              datum,
              betreff: `T-Shirts verkauft, ${stueck} Stück`,
              richtung: 'EINNAHME',
              betrag,
              zahlweg: 'KASSE',
              postenId: (await sicherePosten(tx, veranstaltungId, 'TSHIRT_VERKAUF')).id,
              createdById: ctx.accountId,
            })
          : null
      await tx.tshirtBuchung.create({
        data: {
          art: 'VERKAUF',
          datum,
          betrag,
          veranstaltungId,
          finanzbuchungId: einnahme?.id,
          createdById: ctx.accountId,
          posten: { create: postenAus(mengen) },
        },
      })
    })
    await notiere('VERKAUF', veranstaltungId, ctx.accountId)
  },
})

/** Übernimmt gezählte Mengen. Gebucht wird nur der Unterschied zum rechnerischen Bestand. */
export const tshirtZaehlungProcedure = defineProtectedMutateProcedure({
  key: 'zaehlung',
  recht,
  inputSchema: z.strictObject({ veranstaltungId, gezaehlt: mengenSchema }),
  async handler({ ctx, input: { veranstaltungId, gezaehlt } }) {
    const tshirts = await requireTshirts(ctx, veranstaltungId)
    requireGroessen(tshirts, gezaehlt)
    const unterschied = Object.fromEntries(
      rechneBestand(tshirts.groessen, tshirts.gruppen, tshirts.buchungen).map(({ groesse, da }) => [
        groesse.id,
        (gezaehlt[groesse.id] ?? da) - da,
      ])
    )
    const posten = postenAus(unterschied)
    if (posten.length === 0) return
    await prisma.tshirtBuchung.create({
      data: { art: 'ZAEHLUNG', datum: heute(), veranstaltungId, createdById: ctx.accountId, posten: { create: posten } },
    })
    await notiere('ZAEHLUNG', veranstaltungId, ctx.accountId)
  },
})

/** Löscht eine Bestellung, einen Verkauf oder eine Zählung, die falsch eingetragen wurden */
export const tshirtBuchungRemoveProcedure = defineProtectedMutateProcedure({
  key: 'buchungRemove',
  recht,
  inputSchema: z.strictObject({ veranstaltungId, id: z.string().uuid() }),
  async handler({ ctx, input }) {
    requireVeranstaltung(ctx, recht, input.veranstaltungId)
    await prisma.$transaction(async (tx) => {
      const buchung = await tx.tshirtBuchung.findFirst({ where: { ...input, art: { not: 'AUSGABE' } } })
      if (buchung === null) throw new TRPCError({ code: 'NOT_FOUND' })
      await tx.tshirtBuchung.delete({ where: { id: buchung.id } })
      // Im Kassenbuch bleibt der Verkauf stehen und wird mit einer Gegenbuchung aufgehoben
      if (buchung.finanzbuchungId) {
        await bucheGegen(tx, buchung.finanzbuchungId, { accountId: ctx.accountId, datum: heute() })
      }
    })
    await logActivity({
      type: 'DELETE',
      description: 'Buchung der T-Shirts gelöscht',
      subjectType: 'veranstaltung',
      subjectId: input.veranstaltungId,
      causerId: ctx.accountId,
    })
  },
})
