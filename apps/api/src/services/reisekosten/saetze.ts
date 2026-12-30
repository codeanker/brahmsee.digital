import { ReisekostenFrist, ReisekostenStrecke, type Prisma } from '@prisma/client'
import { TRPCError } from '@trpc/server'
import z from 'zod'

import { formatDate } from '@codeanker/helpers'

import prisma from '../../prisma.js'
import { defineProtectedMutateProcedure, defineProtectedQueryProcedure } from '../../types/defineProcedure.js'
import logActivity from '../../util/activity.js'
import { geltungsbereich, heute, requirePlattform } from '../../util/zugriff.js'
import { accountName, personName } from '../finanzen/laden.js'
import { tagSchema } from '../veranstaltung/veranstaltung.schema.js'
import { satzAm, sortiereStufen } from './rechnen.js'

const satzSelect = {
  id: true,
  gueltigAb: true,
  beispiel: true,
  stufen: { select: { bis: true, betrag: true } },
  jeHinUndRueck: true,
  festerBetrag: true,
  materialJeKm: true,
  strecke: true,
  abweichungErlaubt: true,
  startVorschlagen: true,
  belegPflicht: true,
  frist: true,
  mitfahrendeAbfragen: true,
} satisfies Prisma.ReisekostensatzSelect

export async function ladeSaetze(tx: Prisma.TransactionClient = prisma) {
  const saetze = await tx.reisekostensatz.findMany({ orderBy: { gueltigAb: 'desc' }, select: satzSelect })
  return saetze.map((satz) => ({ ...satz, stufen: sortiereStufen(satz.stufen) }))
}

/** Der Satz für den Tag der Fahrt. Vor der ersten Fassung gilt die erste. */
export function requireSatz<T extends { gueltigAb: Date }>(saetze: readonly T[], tag: Date): T {
  const satz = satzAm(saetze, tag) ?? saetze.at(-1)
  if (!satz) throw new TRPCError({ code: 'BAD_REQUEST', message: 'Für Reisekosten sind noch keine Sätze hinterlegt.' })
  return satz
}

export const reisekostenSaetzeProcedure = defineProtectedQueryProcedure({
  key: 'saetze',
  recht: 'finanzen.ansehen',
  inputSchema: z.void(),
  async handler({ ctx }) {
    const [saetze, namen] = await Promise.all([
      ladeSaetze(),
      prisma.reisekostensatz.findMany({ select: { id: true, geaendertAm: true, geaendertVon: accountName } }),
    ])
    const von = new Map(namen.map((eintrag) => [eintrag.id, eintrag]))
    const gueltig = satzAm(saetze, heute())
    return {
      bearbeitbar: geltungsbereich(ctx, 'finanzen.saetze').plattform,
      fassungen: saetze.map((satz) => {
        const { geaendertAm, geaendertVon } = von.get(satz.id)!
        return {
          ...satz,
          gueltig: satz.id === gueltig?.id,
          geaendertAm,
          geaendertVon: geaendertVon && personName(geaendertVon.person),
        }
      }),
    }
  },
})

const cent = z.number().int().min(0).max(100_000)

const datenSchema = z.strictObject({
  gueltigAb: tagSchema,
  stufen: z
    .array(z.strictObject({ bis: z.number().int().min(1).max(100_000).nullable(), betrag: cent }))
    .min(1)
    .max(20)
    .refine((stufen) => stufen.filter(({ bis }) => bis === null).length === 1, { message: 'Die letzte Stufe hat kein Ende.' })
    .refine((stufen) => new Set(stufen.map(({ bis }) => bis)).size === stufen.length, {
      message: 'Zwei Stufen enden beim selben Kilometer.',
    }),
  jeHinUndRueck: z.boolean(),
  festerBetrag: z.boolean(),
  materialJeKm: cent,
  strecke: z.nativeEnum(ReisekostenStrecke),
  abweichungErlaubt: z.boolean(),
  startVorschlagen: z.boolean(),
  belegPflicht: z.boolean(),
  frist: z.nativeEnum(ReisekostenFrist),
  mitfahrendeAbfragen: z.boolean(),
})

/** Ändert eine Fassung oder legt ohne ID eine neue an. Eingereichte Abrechnungen haben ihren Rechenweg schon gespeichert. */
export const reisekostenSatzSpeichernProcedure = defineProtectedMutateProcedure({
  key: 'satzSpeichern',
  recht: 'finanzen.saetze',
  inputSchema: z.strictObject({ id: z.string().uuid().optional(), daten: datenSchema }),
  async handler({ ctx, input: { id, daten } }) {
    requirePlattform(ctx, 'finanzen.saetze')
    const { stufen, ...rest } = daten
    const doppelt = await prisma.reisekostensatz.findUnique({ where: { gueltigAb: daten.gueltigAb }, select: { id: true } })
    if (doppelt && doppelt.id !== id) {
      throw new TRPCError({ code: 'BAD_REQUEST', message: `Ab ${formatDate(daten.gueltigAb)} gibt es schon eine Fassung.` })
    }
    const data = { ...rest, beispiel: false, geaendertAm: new Date(), geaendertVonId: ctx.accountId }
    const satz = await prisma.$transaction(async (tx) => {
      if (!id) return tx.reisekostensatz.create({ data: { ...data, stufen: { create: stufen } }, select: { id: true } })
      await tx.reisekostenStufe.deleteMany({ where: { satzId: id } })
      return tx.reisekostensatz.update({ where: { id }, data: { ...data, stufen: { create: stufen } }, select: { id: true } })
    })
    await logActivity({
      type: id ? 'UPDATE' : 'CREATE',
      description: `Sätze für Reisekosten ab ${formatDate(daten.gueltigAb)} ${id ? 'geändert' : 'angelegt'}`,
      subjectType: 'reisekostensatz',
      subjectId: satz.id,
      causerId: ctx.accountId,
    })
    return satz
  },
})
