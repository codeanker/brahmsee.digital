import type { Prisma } from '@prisma/client'
import { TRPCError } from '@trpc/server'
import z from 'zod'

import prisma from '../../prisma.js'
import { defineProtectedMutateProcedure, defineProtectedQueryProcedure } from '../../types/defineProcedure.js'
import logActivity from '../../util/activity.js'
import { kurzeIban } from '../../util/iban.js'
import { heute, requireVeranstaltung } from '../../util/zugriff.js'
import { tagSchema } from '../veranstaltung/veranstaltung.schema.js'
import { ibanSchema } from './buchungen.js'
import { fasseUeberweisungen, sepaDatei } from './sepa.js'

const veranstaltungId = z.string().uuid()

/** Freigegebene Auslagen und Reisekosten, die noch niemand überwiesen hat */
const offenWhere = (veranstaltungId: string): Prisma.FinanzbuchungWhereInput => ({
  veranstaltungId,
  stand: 'GEBUCHT',
  zahlweg: 'AUSGELEGT',
  richtung: 'AUSGABE',
  auszahlungId: null,
  gegenbuchung: null,
  gegenbuchungZuId: null,
})

export const finanzenAuszahlungGetProcedure = defineProtectedQueryProcedure({
  key: 'auszahlung',
  recht: 'finanzen.freigeben',
  inputSchema: z.strictObject({ veranstaltungId }),
  async handler({ ctx, input: { veranstaltungId } }) {
    requireVeranstaltung(ctx, 'finanzen.freigeben', veranstaltungId)
    const [finanzplan, buchungen, frueher] = await Promise.all([
      prisma.finanzplan.findUnique({ where: { veranstaltungId }, select: { kontoInhaber: true, kontoIban: true } }),
      prisma.finanzbuchung.findMany({
        where: offenWhere(veranstaltungId),
        orderBy: [{ gegenueber: 'asc' }, { datum: 'asc' }, { id: 'asc' }],
        select: { id: true, betreff: true, gegenueber: true, betrag: true, iban: true, reisekosten: { select: { art: true } } },
      }),
      prisma.auszahlung.findMany({
        where: { veranstaltungId },
        orderBy: { createdAt: 'desc' },
        select: { id: true, createdAt: true, ausfuehrenAm: true, buchungen: { select: { betrag: true } } },
      }),
    ])
    return {
      veranstaltungId,
      konto:
        finanzplan?.kontoIban && finanzplan.kontoInhaber
          ? { inhaber: finanzplan.kontoInhaber, iban: kurzeIban(finanzplan.kontoIban) }
          : null,
      offen: buchungen.map(({ iban, ...buchung }) => ({ ...buchung, konto: iban && kurzeIban(iban) })),
      frueher: frueher.map(({ buchungen, ...auszahlung }) => ({
        ...auszahlung,
        betrag: buchungen.reduce((n, { betrag }) => n + betrag, 0),
      })),
    }
  },
})

/** Konto, von dem überwiesen wird */
export const finanzenKontoPatchProcedure = defineProtectedMutateProcedure({
  key: 'kontoPatch',
  recht: 'finanzen.freigeben',
  inputSchema: z.strictObject({ veranstaltungId, inhaber: z.string().trim().min(1).max(70), iban: ibanSchema }),
  async handler({ ctx, input: { veranstaltungId, inhaber, iban } }) {
    requireVeranstaltung(ctx, 'finanzen.freigeben', veranstaltungId)
    const daten = { kontoInhaber: inhaber, kontoIban: iban }
    await prisma.finanzplan.upsert({ where: { veranstaltungId }, create: { veranstaltungId, ...daten }, update: daten })
    await logActivity({
      type: 'UPDATE',
      description: 'Konto für Auszahlungen geändert',
      subjectType: 'veranstaltung',
      subjectId: veranstaltungId,
      causerId: ctx.accountId,
    })
  },
})

/** Fasst die gewählten Buchungen zu einer Auszahlung zusammen. Danach gelten sie als erstattet. */
export const finanzenAuszahlenProcedure = defineProtectedMutateProcedure({
  key: 'auszahlen',
  recht: 'finanzen.freigeben',
  inputSchema: z.strictObject({
    veranstaltungId,
    buchungIds: z.array(z.string().uuid()).min(1).max(1000),
    ausfuehrenAm: tagSchema,
    verwendungszweck: z.string().trim().min(1).max(140),
  }),
  async handler({ ctx, input: { veranstaltungId, buchungIds, ...daten } }) {
    requireVeranstaltung(ctx, 'finanzen.freigeben', veranstaltungId)
    if (daten.ausfuehrenAm < heute()) throw new TRPCError({ code: 'BAD_REQUEST', message: 'Der Tag liegt in der Vergangenheit.' })
    const ids = Array.from(new Set(buchungIds))
    const { kontoInhaber, kontoIban } = (await prisma.finanzplan.findUnique({ where: { veranstaltungId } })) ?? {}
    if (!kontoInhaber || !kontoIban) {
      throw new TRPCError({ code: 'BAD_REQUEST', message: 'Trage zuerst das Konto ein, von dem überwiesen wird.' })
    }
    const { id } = await prisma.$transaction(async (tx) => {
      const auszahlung = await tx.auszahlung.create({
        data: { ...daten, veranstaltungId, kontoInhaber, kontoIban, createdById: ctx.accountId },
      })
      // Alles in einer Bedingung, damit nichts zweimal ausgezahlt wird
      const { count } = await tx.finanzbuchung.updateMany({
        where: { AND: [offenWhere(veranstaltungId), { id: { in: ids }, iban: { not: null } }] },
        data: { auszahlungId: auszahlung.id },
      })
      if (count !== ids.length) {
        throw new TRPCError({ code: 'CONFLICT', message: 'Ein Betrag ist schon ausgezahlt oder hat keine Kontonummer.' })
      }
      return auszahlung
    })
    await logActivity({
      type: 'CREATE',
      description: `Auszahlung über ${ids.length} Beträge angelegt`,
      subjectType: 'veranstaltung',
      subjectId: veranstaltungId,
      causerId: ctx.accountId,
    })
    return { id }
  },
})

/** SEPA-Datei einer Auszahlung, auch später noch einmal */
export const finanzenSepaProcedure = defineProtectedMutateProcedure({
  key: 'sepa',
  recht: 'finanzen.freigeben',
  inputSchema: z.strictObject({ id: z.string().uuid() }),
  async handler({ ctx, input: { id } }) {
    const auszahlung = await prisma.auszahlung.findUnique({
      where: { id },
      include: { buchungen: { orderBy: { id: 'asc' }, select: { betrag: true, iban: true, kontoinhaber: true, gegenueber: true } } },
    })
    if (auszahlung === null) throw new TRPCError({ code: 'NOT_FOUND' })
    requireVeranstaltung(ctx, 'finanzen.freigeben', auszahlung.veranstaltungId)
    const posten = auszahlung.buchungen.flatMap(({ betrag, iban, kontoinhaber, gegenueber }) =>
      iban ? [{ betrag, iban, inhaber: kontoinhaber ?? gegenueber }] : []
    )
    await logActivity({
      type: 'OTHER',
      description: 'SEPA-Datei heruntergeladen',
      subjectType: 'veranstaltung',
      subjectId: auszahlung.veranstaltungId,
      causerId: ctx.accountId,
    })
    return {
      name: `SEPA-${auszahlung.ausfuehrenAm.toISOString().slice(0, 10)}.xml`,
      xml: sepaDatei(
        {
          id,
          erstelltAm: auszahlung.createdAt,
          ausfuehrenAm: auszahlung.ausfuehrenAm,
          konto: { inhaber: auszahlung.kontoInhaber, iban: auszahlung.kontoIban },
        },
        fasseUeberweisungen(posten, auszahlung.verwendungszweck)
      ),
    }
  },
})
