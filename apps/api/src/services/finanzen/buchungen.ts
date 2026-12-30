import { BuchungRichtung, type Prisma, Zahlweg } from '@prisma/client'
import { TRPCError } from '@trpc/server'
import z from 'zod'

import prisma from '../../prisma.js'
import { defineProtectedMutateProcedure, defineProtectedQueryProcedure } from '../../types/defineProcedure.js'
import logActivity from '../../util/activity.js'
import { istIban, ibanOhneLeerzeichen } from '../../util/iban.js'
import { hatRechtFuer, heute, requireVeranstaltung, type Actor } from '../../util/zugriff.js'
import { tagSchema } from '../veranstaltung/veranstaltung.schema.js'
import { buche, bucheGegen, naechsteKassennummer, requirePosten } from './buchen.js'
import { accountName, dateiAnsicht, personName } from './laden.js'
import { meldeErstattung } from './mail.js'
import { centSchema } from './plan.js'
import { brauchtBeleg } from './rechnen.js'

const veranstaltungId = z.string().uuid()
const inputSchema = z.strictObject({ veranstaltungId })

const buchungInclude = {
  posten: { select: { id: true, name: true, zweck: true } },
  person: { select: { id: true, firstname: true, lastname: true, photoId: true } },
  createdBy: accountName,
  geprueftVon: accountName,
  belege: { include: { datei: true }, orderBy: { createdAt: 'asc' } },
  gegenbuchung: { select: { id: true } },
  kassenzaehlung: { select: { id: true } },
  kioskabschluss: { select: { id: true } },
  tshirtBuchung: { select: { id: true } },
  reisekosten: { select: { id: true, art: true } },
} satisfies Prisma.FinanzbuchungInclude

/** Alle Buchungen der Veranstaltung mit Belegen. Kontonummern stehen nicht dabei. */
export const finanzenBuchungenProcedure = defineProtectedQueryProcedure({
  key: 'buchungen',
  recht: 'finanzen.ansehen',
  inputSchema,
  async handler({ ctx, input }) {
    requireVeranstaltung(ctx, 'finanzen.ansehen', input.veranstaltungId)
    const buchungen = await prisma.finanzbuchung.findMany({
      where: input,
      orderBy: [{ datum: 'desc' }, { createdAt: 'desc' }, { id: 'desc' }],
      include: buchungInclude,
    })
    return Promise.all(
      buchungen.map(async ({ belege, iban, kassenzaehlung, kioskabschluss, tshirtBuchung, reisekosten, ...buchung }) => {
        const automatisch = !!(kassenzaehlung ?? kioskabschluss ?? tshirtBuchung ?? reisekosten)
        return {
          id: buchung.id,
          createdAt: buchung.createdAt,
          datum: buchung.datum,
          betreff: buchung.betreff,
          gegenueber: buchung.gegenueber,
          richtung: buchung.richtung,
          betrag: buchung.betrag,
          umsatzsteuer: buchung.umsatzsteuer,
          zahlweg: buchung.zahlweg,
          stand: buchung.stand,
          ablehnungsgrund: buchung.ablehnungsgrund,
          kassennummer: buchung.kassennummer,
          posten: buchung.posten,
          person: buchung.person,
          von: buchung.createdBy && personName(buchung.createdBy.person),
          geprueftVon: buchung.geprueftVon && personName(buchung.geprueftVon.person),
          geprueftAm: buchung.geprueftAm,
          belege: await Promise.all(belege.map(async ({ id, datei }) => ({ id, ...(await dateiAnsicht(datei)) }))),
          hatIban: iban !== null,
          ausgezahlt: buchung.auszahlungId !== null,
          /** Aufgehoben oder selbst die Gegenbuchung */
          aufgehoben: buchung.gegenbuchung !== null,
          istGegenbuchung: buchung.gegenbuchungZuId !== null,
          reisekostenId: reisekosten?.id ?? null,
          belegFehlt:
            belege.length === 0 &&
            buchung.stand === 'GEBUCHT' &&
            buchung.gegenbuchung === null &&
            brauchtBeleg({ ...buchung, automatisch, zweck: buchung.posten?.zweck ?? null }),
        }
      })
    )
  },
})

/** Personen, die Geld zurückbekommen können: die Crew und alle mit einer Rolle in der Veranstaltung */
export const finanzenPersonenProcedure = defineProtectedQueryProcedure({
  key: 'personen',
  recht: 'finanzen.bearbeiten',
  inputSchema,
  async handler({ ctx, input }) {
    requireVeranstaltung(ctx, 'finanzen.bearbeiten', input.veranstaltungId)
    return prisma.person.findMany({
      where: erstattbar(input.veranstaltungId),
      orderBy: [{ firstname: 'asc' }, { lastname: 'asc' }, { id: 'asc' }],
      select: { id: true, firstname: true, lastname: true },
    })
  },
})

const erstattbar = (veranstaltungId: string): Prisma.PersonWhereInput => ({
  OR: [
    { anmeldungen: { some: { status: 'BESTAETIGT', unterveranstaltung: { veranstaltungId, type: 'CREW' } } } },
    { account: { rollen: { some: { OR: [{ veranstaltungId }, { veranstaltungId: null }] } } } },
    { account: { role: 'ADMIN' } },
    { account: { belege: { some: { OR: [{ veranstaltungId }, { veranstaltungId: null }] } } } },
    { auslagen: { some: { veranstaltungId } } },
  ],
})

const bankdaten = async (personId: string) => {
  const konto = await prisma.bankverbindung.findFirst({ where: { account: { personId } } })
  return { iban: konto?.iban ?? null, kontoinhaber: konto?.inhaber ?? null }
}

/** Belege aus dem Eingang dieser Veranstaltung, die noch frei sind */
export const eingangWhere = (veranstaltungId: string): Prisma.BelegWhereInput => ({
  buchungId: null,
  fahrt: null,
  OR: [{ veranstaltungId }, { veranstaltungId: null }],
})

const buchungSchema = z.strictObject({
  betreff: z.string().trim().min(1).max(200),
  betrag: centSchema.min(1),
  umsatzsteuer: z.number().int().min(0).max(100).nullable(),
  datum: tagSchema,
  postenId: z.string().uuid(),
  zahlweg: z.nativeEnum(Zahlweg),
})

/** Trägt eine Ausgabe oder Einnahme ein, auf Wunsch gleich mit einem Beleg aus dem Eingang */
export const finanzenBuchungCreateProcedure = defineProtectedMutateProcedure({
  key: 'buchungCreate',
  recht: 'finanzen.bearbeiten',
  inputSchema: buchungSchema.extend({
    veranstaltungId,
    richtung: z.nativeEnum(BuchungRichtung),
    gegenueber: z.string().trim().max(200),
    personId: z.string().uuid().optional(),
    belegId: z.string().uuid().optional(),
  }),
  async handler({ ctx, input: { belegId, personId, ...daten } }) {
    const { veranstaltungId } = daten
    requireVeranstaltung(ctx, 'finanzen.bearbeiten', veranstaltungId)
    await requirePosten(veranstaltungId, daten.postenId)
    const ausgelegt = daten.zahlweg === 'AUSGELEGT'
    if (ausgelegt && (daten.richtung !== 'AUSGABE' || !personId)) {
      throw new TRPCError({ code: 'BAD_REQUEST', message: 'Wähle, wer den Betrag ausgelegt hat.' })
    }
    const person = ausgelegt
      ? await prisma.person.findFirst({
          where: { AND: [{ id: personId }, erstattbar(veranstaltungId)] },
          select: { id: true, firstname: true, lastname: true },
        })
      : undefined
    if (person === null) throw new TRPCError({ code: 'BAD_REQUEST', message: 'Diese Person gehört nicht zur Crew.' })
    // Auslagen anderer gibt nur frei, wer das Recht dazu hat
    const frei = !ausgelegt || hatRechtFuer(ctx, 'finanzen.freigeben', { veranstaltungId })

    const { id } = await prisma.$transaction(async (tx) => {
      const buchung = await buche(tx, {
        ...daten,
        ...(person && {
          personId: person.id,
          gegenueber: daten.gegenueber || personName(person),
          ...(await bankdaten(person.id)),
        }),
        stand: frei ? 'GEBUCHT' : 'ZU_PRUEFEN',
        createdById: ctx.accountId,
        ...(frei && ausgelegt && { geprueftVonId: ctx.accountId, geprueftAm: new Date() }),
      })
      if (belegId) await ordneZu(tx, { belegId, buchungId: buchung.id, veranstaltungId })
      return buchung
    })
    await logActivity({
      type: 'CREATE',
      description: `Buchung „${daten.betreff}“ eingetragen`,
      subjectType: 'veranstaltung',
      subjectId: veranstaltungId,
      causerId: ctx.accountId,
    })
    return { id }
  },
})

async function ordneZu(
  tx: Prisma.TransactionClient,
  { belegId, buchungId, veranstaltungId }: { belegId: string; buchungId: string; veranstaltungId: string }
) {
  const { count } = await tx.beleg.updateMany({
    where: { id: belegId, ...eingangWhere(veranstaltungId) },
    data: { buchungId, veranstaltungId },
  })
  if (count === 0) throw new TRPCError({ code: 'CONFLICT', message: 'Der Beleg ist schon zugeordnet.' })
}

/** Hängt einen Beleg aus dem Eingang an eine vorhandene Buchung */
export const finanzenBelegZuordnenProcedure = defineProtectedMutateProcedure({
  key: 'belegZuordnen',
  recht: 'finanzen.bearbeiten',
  inputSchema: z.strictObject({ veranstaltungId, belegId: z.string().uuid(), buchungId: z.string().uuid() }),
  async handler({ ctx, input }) {
    requireVeranstaltung(ctx, 'finanzen.bearbeiten', input.veranstaltungId)
    await prisma.finanzbuchung.findFirstOrThrow({
      where: { id: input.buchungId, veranstaltungId: input.veranstaltungId, stand: { not: 'ABGELEHNT' } },
      select: { id: true },
    })
    await prisma.$transaction((tx) => ordneZu(tx, input))
  },
})

/** Die Buchung, sofern der Account in ihrer Veranstaltung das Recht hat */
async function requireBuchung(ctx: Actor, recht: 'finanzen.freigeben' | 'finanzen.bearbeiten', id: string) {
  const buchung = await prisma.finanzbuchung.findUnique({
    where: { id },
    include: { reisekosten: { select: { id: true } }, person: { select: { email: true, firstname: true } } },
  })
  if (buchung === null || !hatRechtFuer(ctx, recht, buchung)) throw new TRPCError({ code: 'NOT_FOUND' })
  return buchung
}

async function requireAuslage(ctx: Actor, id: string) {
  const buchung = await requireBuchung(ctx, 'finanzen.freigeben', id)
  if (buchung.stand !== 'ZU_PRUEFEN' || buchung.reisekosten) {
    throw new TRPCError({ code: 'BAD_REQUEST', message: 'Diese Auslage ist schon geprüft.' })
  }
  return buchung
}

/** Bucht eine eingereichte Auslage. Ist sie nicht aus der Kasse bezahlt, steht sie danach zum Auszahlen bereit. */
export const finanzenAuslageBuchenProcedure = defineProtectedMutateProcedure({
  key: 'auslageBuchen',
  recht: 'finanzen.freigeben',
  inputSchema: buchungSchema.extend({ id: z.string().uuid() }),
  async handler({ ctx, input: { id, ...daten } }) {
    const { veranstaltungId, person } = await requireAuslage(ctx, id)
    await requirePosten(veranstaltungId, daten.postenId)
    await prisma.$transaction(async (tx) => {
      const { count } = await tx.finanzbuchung.updateMany({
        where: { id, stand: 'ZU_PRUEFEN' },
        data: {
          ...daten,
          stand: 'GEBUCHT',
          geprueftVonId: ctx.accountId,
          geprueftAm: new Date(),
          kassennummer: daten.zahlweg === 'KASSE' ? await naechsteKassennummer(tx, veranstaltungId) : null,
        },
      })
      if (count === 0) throw new TRPCError({ code: 'CONFLICT', message: 'Diese Auslage hat gerade jemand anderes geprüft.' })
    })
    await notierePruefung(ctx.accountId, veranstaltungId, `Auslage „${daten.betreff}“ gebucht`)
    if (person) await meldeErstattung(veranstaltungId, person, { stand: 'FREIGEGEBEN', ...daten })
  },
})

export const finanzenAuslageAblehnenProcedure = defineProtectedMutateProcedure({
  key: 'auslageAblehnen',
  recht: 'finanzen.freigeben',
  inputSchema: z.strictObject({ id: z.string().uuid(), grund: z.string().trim().min(1).max(500) }),
  async handler({ ctx, input: { id, grund } }) {
    const { veranstaltungId, person, betreff, betrag } = await requireAuslage(ctx, id)
    await prisma.finanzbuchung.updateMany({
      where: { id, stand: 'ZU_PRUEFEN' },
      data: { stand: 'ABGELEHNT', ablehnungsgrund: grund, geprueftVonId: ctx.accountId, geprueftAm: new Date() },
    })
    await notierePruefung(ctx.accountId, veranstaltungId, `Auslage „${betreff}“ abgelehnt`)
    if (person) await meldeErstattung(veranstaltungId, person, { stand: 'ABGELEHNT', betreff, betrag, nachricht: grund })
  },
})

const notierePruefung = (causerId: string, subjectId: string, description: string) =>
  logActivity({ type: 'UPDATE', description, subjectType: 'veranstaltung', subjectId, causerId })

/** Berichtigt einen Fehler. Automatische Buchungen hebt der Bereich auf, aus dem sie kommen. */
export const finanzenGegenbuchungProcedure = defineProtectedMutateProcedure({
  key: 'gegenbuchung',
  recht: 'finanzen.bearbeiten',
  inputSchema: z.strictObject({ id: z.string().uuid() }),
  async handler({ ctx, input: { id } }) {
    const { veranstaltungId, betreff, reisekosten } = await requireBuchung(ctx, 'finanzen.bearbeiten', id)
    const ausTshirts = await prisma.tshirtBuchung.count({ where: { finanzbuchungId: id } })
    if (ausTshirts > 0) {
      throw new TRPCError({ code: 'BAD_REQUEST', message: 'Lösche den Verkauf bei den T-Shirts, dann entsteht die Gegenbuchung.' })
    }
    if (reisekosten) {
      throw new TRPCError({ code: 'BAD_REQUEST', message: 'Reisekosten gibst du in der Abrechnung zurück.' })
    }
    await prisma.$transaction((tx) => bucheGegen(tx, id, { accountId: ctx.accountId, datum: heute() }))
    await notierePruefung(ctx.accountId, veranstaltungId, `Buchung „${betreff}“ mit Gegenbuchung aufgehoben`)
  },
})

/** Kontonummer einer Auslage. Jeder Abruf steht in der Aktivität. */
export const finanzenIbanProcedure = defineProtectedMutateProcedure({
  key: 'iban',
  recht: 'finanzen.freigeben',
  inputSchema: z.strictObject({ id: z.string().uuid() }),
  async handler({ ctx, input: { id } }) {
    const { iban, kontoinhaber, veranstaltungId, betreff } = await requireBuchung(ctx, 'finanzen.freigeben', id)
    await logActivity({
      type: 'OTHER',
      description: `Kontonummer zu „${betreff}“ angesehen`,
      subjectType: 'veranstaltung',
      subjectId: veranstaltungId,
      causerId: ctx.accountId,
    })
    return { iban, kontoinhaber }
  },
})

export const ibanSchema = z
  .string()
  .max(50)
  .transform(ibanOhneLeerzeichen)
  .refine(istIban, { message: 'Diese IBAN stimmt nicht.' })

/** Trägt ein Konto nach, wenn die Person keins angegeben hat */
export const finanzenIbanSetzenProcedure = defineProtectedMutateProcedure({
  key: 'ibanSetzen',
  recht: 'finanzen.freigeben',
  inputSchema: z.strictObject({ id: z.string().uuid(), iban: ibanSchema, kontoinhaber: z.string().trim().min(1).max(70) }),
  async handler({ ctx, input: { id, ...konto } }) {
    const { auszahlungId, veranstaltungId, betreff } = await requireBuchung(ctx, 'finanzen.freigeben', id)
    if (auszahlungId) throw new TRPCError({ code: 'BAD_REQUEST', message: 'Das Geld ist schon ausgezahlt.' })
    await prisma.finanzbuchung.update({ where: { id }, data: konto })
    await notierePruefung(ctx.accountId, veranstaltungId, `Kontonummer zu „${betreff}“ eingetragen`)
  },
})
