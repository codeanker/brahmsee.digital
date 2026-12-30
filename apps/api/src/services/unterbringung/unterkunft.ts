import { TRPCError } from '@trpc/server'
import z from 'zod'

import prisma from '../../prisma.js'
import { defineProtectedMutateProcedure, defineProtectedQueryProcedure } from '../../types/defineProcedure.js'
import logActivity from '../../util/activity.js'
import { hatRechtFuer, requireVeranstaltung, type Actor } from '../../util/zugriff.js'
import { belegteZelte, freieZelte } from '../zelt/verfuegbar.js'
import { requireUnterkunft } from './requireRaum.js'

const recht = 'unterbringung.bearbeiten'

const data = z.strictObject({
  name: z.string().trim().min(1).max(100),
  zusatz: z.string().trim().max(100).nullable(),
})

export const unterkunftCreateProcedure = defineProtectedMutateProcedure({
  key: 'unterkunftCreate',
  recht,
  inputSchema: z.strictObject({ veranstaltungId: z.string().uuid(), data }),
  async handler({ ctx, input: { veranstaltungId, data } }) {
    requireVeranstaltung(ctx, recht, veranstaltungId)
    const position = await prisma.unterkunft.count({ where: { veranstaltungId } })
    return prisma.unterkunft.create({
      data: { ...data, zusatz: data.zusatz || null, position, veranstaltungId },
      select: { id: true },
    })
  },
})

export const unterkunftPatchProcedure = defineProtectedMutateProcedure({
  key: 'unterkunftPatch',
  recht,
  inputSchema: z.strictObject({ id: z.string().uuid(), data }),
  async handler({ ctx, input: { id, data } }) {
    await requireUnterkunft(ctx, recht, id)
    return prisma.unterkunft.update({ where: { id }, data: { ...data, zusatz: data.zusatz || null }, select: { id: true } })
  },
})

/** Löscht die Unterkunft mit allen Räumen. Wer dort eingeteilt war, muss neu verteilt werden. */
export const unterkunftRemoveProcedure = defineProtectedMutateProcedure({
  key: 'unterkunftRemove',
  recht,
  inputSchema: z.strictObject({ id: z.string().uuid() }),
  async handler({ ctx, input: { id } }) {
    const { name, veranstaltungId } = await requireUnterkunft(ctx, recht, id)
    await prisma.unterkunft.delete({ where: { id } })
    await logActivity({
      type: 'DELETE',
      description: `Unterkunft „${name}“ gelöscht`,
      subjectType: 'veranstaltung',
      subjectId: veranstaltungId,
      causerId: ctx.accountId,
    })
  },
})

/** Die letzte Veranstaltung vor dieser, die Unterkünfte hat und die der Account ansehen darf */
async function vorlage(actor: Actor, veranstaltungId: string) {
  requireVeranstaltung(actor, recht, veranstaltungId)
  const { beginn, ortId } = await prisma.veranstaltung.findUniqueOrThrow({
    where: { id: veranstaltungId },
    select: { beginn: true, ortId: true },
  })
  const fruehere = await prisma.veranstaltung.findMany({
    where: { beginn: { lt: beginn }, ortId, unterkuenfte: { some: {} } },
    orderBy: { beginn: 'desc' },
    select: { id: true, name: true, beginn: true },
  })
  return fruehere.find(({ id }) => hatRechtFuer(actor, 'unterbringung.ansehen', { veranstaltungId: id })) ?? null
}

export const unterkuenfteVorlageProcedure = defineProtectedQueryProcedure({
  key: 'vorlage',
  recht,
  inputSchema: z.strictObject({ veranstaltungId: z.string().uuid() }),
  handler: ({ ctx, input }) => vorlage(ctx, input.veranstaltungId),
})

/**
 * Übernimmt Häuser, Zimmer und Zeltplätze aus der vorigen Veranstaltung am selben Ort, ohne Belegung. Unterkünfte mit
 * gleichem Namen bleiben, wie sie sind. Zelte kommen mit, soweit sie im neuen Zeitraum noch frei sind.
 */
export const unterkuenfteUebernehmenProcedure = defineProtectedMutateProcedure({
  key: 'uebernehmen',
  recht,
  inputSchema: z.strictObject({ veranstaltungId: z.string().uuid() }),
  async handler({ ctx, input: { veranstaltungId } }) {
    const quelle = await vorlage(ctx, veranstaltungId)
    if (quelle === null) {
      throw new TRPCError({ code: 'NOT_FOUND', message: 'Es gibt keine frühere Veranstaltung mit Unterkünften.' })
    }
    const [alte, vorhandene, frei] = await Promise.all([
      prisma.unterkunft.findMany({
        where: { veranstaltungId: quelle.id },
        orderBy: [{ position: 'asc' }, { id: 'asc' }],
        include: { raeume: { orderBy: [{ position: 'asc' }, { id: 'asc' }] } },
      }),
      prisma.unterkunft.findMany({ where: { veranstaltungId }, select: { name: true } }),
      freieZelte(veranstaltungId),
    ])
    const namen = new Set(vorhandene.map(({ name }) => name))
    const neue = alte.filter(({ name }) => !namen.has(name))

    return prisma.$transaction(async (tx) => {
      const aufgestellt = await belegteZelte(tx, veranstaltungId)
      let ohneZelt = 0
      for (const [index, { name, zusatz, raeume }] of neue.entries()) {
        const mitgenommen = raeume.filter(({ art, zeltbestandId }) => {
          if (art !== 'ZELT') return true
          const uebrig = zeltbestandId ? (frei.get(zeltbestandId) ?? 0) - (aufgestellt.get(zeltbestandId) ?? 0) : 0
          if (!zeltbestandId || uebrig <= 0) {
            ohneZelt++
            return false
          }
          aufgestellt.set(zeltbestandId, (aufgestellt.get(zeltbestandId) ?? 0) + 1)
          return true
        })
        await tx.unterkunft.create({
          data: {
            name,
            zusatz,
            position: vorhandene.length + index,
            veranstaltungId,
            raeume: {
              create: mitgenommen.map(({ name, art, plaetze, position, zeltbestandId }) => ({
                name,
                art,
                plaetze,
                position,
                zeltbestandId,
              })),
            },
          },
        })
      }
      // Jedes aufgestellte Zelt muss auch eingeplant sein
      for (const [zeltbestandId, anzahl] of aufgestellt) {
        const schluessel = { veranstaltungId_zeltbestandId: { veranstaltungId, zeltbestandId } }
        const einsatz = await tx.zelteinsatz.findUnique({ where: schluessel })
        await tx.zelteinsatz.upsert({
          where: schluessel,
          create: { veranstaltungId, zeltbestandId, anzahl },
          update: { anzahl: Math.max(anzahl, einsatz?.anzahl ?? 0) },
        })
      }
      return { unterkuenfte: neue.length, ohneZelt }
    })
  },
})
