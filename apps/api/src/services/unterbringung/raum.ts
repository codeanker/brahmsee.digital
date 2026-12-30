import { RaumArt } from '@prisma/client'
import { TRPCError } from '@trpc/server'
import z from 'zod'

import prisma from '../../prisma.js'
import { defineProtectedMutateProcedure } from '../../types/defineProcedure.js'
import { belegteZelte } from '../zelt/verfuegbar.js'
import { belegungSchema } from './belegung.schema.js'
import { fortlaufendeNamen, naechsteZeltnummer } from './namen.js'
import { requireGruppen, requireRaum, requireUnterkunft } from './requireRaum.js'

const recht = 'unterbringung.bearbeiten'
const plaetze = z.number().int().min(1).max(200)
const text = z.string().trim().max(200).nullable()

const naechstePosition = async (unterkunftId: string) => {
  const { _max } = await prisma.schlafraum.aggregate({ where: { unterkunftId }, _max: { position: true } })
  return (_max.position ?? -1) + 1
}

/** Legt mehrere gleiche Zimmer oder Hütten auf einmal an */
export const raeumeCreateProcedure = defineProtectedMutateProcedure({
  key: 'raeumeCreate',
  recht,
  inputSchema: z.strictObject({
    unterkunftId: z.string().uuid(),
    bezeichnung: z.string().trim().min(1).max(100),
    art: z.enum([RaumArt.ZIMMER, RaumArt.HUETTE, RaumArt.EINZELHUETTE]),
    anzahl: z.number().int().min(1).max(100),
    plaetze,
  }),
  async handler({ ctx, input: { unterkunftId, bezeichnung, art, anzahl, plaetze } }) {
    await requireUnterkunft(ctx, recht, unterkunftId)
    const namen = fortlaufendeNamen(bezeichnung, anzahl)
    const doppelt = await prisma.schlafraum.findFirst({
      where: { unterkunftId, name: { in: namen } },
      select: { name: true },
    })
    if (doppelt !== null) {
      throw new TRPCError({ code: 'BAD_REQUEST', message: `„${doppelt.name}“ gibt es hier schon.` })
    }
    const position = await naechstePosition(unterkunftId)
    await prisma.schlafraum.createMany({
      data: namen.map((name, i) => ({ name, art, plaetze, position: position + i, unterkunftId })),
    })
  },
})

/** Stellt eingeplante Zelte auf einen Platz. Plätze und Herkunft kommen aus dem Bestand. */
export const zelteAufstellenProcedure = defineProtectedMutateProcedure({
  key: 'zelteAufstellen',
  recht,
  inputSchema: z.strictObject({
    unterkunftId: z.string().uuid(),
    zeltbestandId: z.string().uuid(),
    anzahl: z.number().int().min(1).max(100),
  }),
  async handler({ ctx, input: { unterkunftId, zeltbestandId, anzahl } }) {
    const { veranstaltungId } = await requireUnterkunft(ctx, recht, unterkunftId)
    const position = await naechstePosition(unterkunftId)
    await prisma.$transaction(async (tx) => {
      const einsatz = await tx.zelteinsatz.findUnique({
        where: { veranstaltungId_zeltbestandId: { veranstaltungId, zeltbestandId } },
        select: { anzahl: true, zeltbestand: { select: { zelttyp: { select: { plaetze: true } } } } },
      })
      const uebrig = (einsatz?.anzahl ?? 0) - ((await belegteZelte(tx, veranstaltungId)).get(zeltbestandId) ?? 0)
      if (einsatz === null || uebrig < anzahl) {
        throw new TRPCError({ code: 'BAD_REQUEST', message: `Davon sind nur noch ${Math.max(uebrig, 0)} Zelte eingeplant.` })
      }
      const zelte = await tx.schlafraum.findMany({
        where: { unterkunft: { veranstaltungId }, art: 'ZELT' },
        select: { name: true },
      })
      const nummer = naechsteZeltnummer(zelte.map(({ name }) => name))
      await tx.schlafraum.createMany({
        data: Array.from({ length: anzahl }, (_, i) => ({
          name: `Zelt ${nummer + i}`,
          art: 'ZELT' as const,
          plaetze: einsatz.zeltbestand.zelttyp.plaetze,
          position: position + i,
          unterkunftId,
          zeltbestandId,
        })),
      })
    })
  },
})

/** Ändert einen Raum. `belegungen` ersetzt die ganze Belegung des Raums. */
export const raumPatchProcedure = defineProtectedMutateProcedure({
  key: 'raumPatch',
  recht,
  inputSchema: z.strictObject({
    id: z.string().uuid(),
    data: z
      .strictObject({
        name: z.string().trim().min(1).max(100),
        plaetze,
        reserviertFuer: text,
        bemerkung: text,
        belegungen: z
          .array(belegungSchema)
          .max(100)
          .refine((liste) => new Set(liste.map(({ gruppeId }) => gruppeId)).size === liste.length, {
            message: 'Jede Gliederung darf im Raum nur einmal stehen.',
          }),
      })
      .partial(),
  }),
  async handler({ ctx, input: { id, data } }) {
    const raum = await requireRaum(ctx, recht, id)
    const { belegungen, reserviertFuer, bemerkung, plaetze, name } = data
    if (raum.art === 'ZELT' && plaetze !== undefined && plaetze !== raum.plaetze) {
      throw new TRPCError({ code: 'BAD_REQUEST', message: 'Die Plätze eines Zelts kommen aus dem Bestand.' })
    }
    if (belegungen) await requireGruppen(raum.unterkunft.veranstaltungId, belegungen.map(({ gruppeId }) => gruppeId))

    await prisma.$transaction(async (tx) => {
      await tx.schlafraum.update({
        where: { id },
        data: {
          name,
          plaetze,
          reserviertFuer: reserviertFuer === undefined ? undefined : reserviertFuer || null,
          bemerkung: bemerkung === undefined ? undefined : bemerkung || null,
        },
      })
      if (belegungen === undefined) return
      await tx.belegung.deleteMany({ where: { schlafraumId: id } })
      await tx.belegung.createMany({
        data: belegungen.map(({ gruppeId, ...zahlen }) => ({ ...zahlen, schlafraumId: id, unterveranstaltungId: gruppeId })),
      })
      await tx.anmeldung.updateMany({
        where: { schlafraumId: id, unterveranstaltungId: { notIn: belegungen.map(({ gruppeId }) => gruppeId) } },
        data: { schlafraumId: null, bett: null },
      })
    })
  },
})

export const raeumeRemoveProcedure = defineProtectedMutateProcedure({
  key: 'raeumeRemove',
  recht,
  inputSchema: z.strictObject({ unterkunftId: z.string().uuid(), ids: z.array(z.string().uuid()).min(1).max(200) }),
  async handler({ ctx, input: { unterkunftId, ids } }) {
    await requireUnterkunft(ctx, recht, unterkunftId)
    const { count } = await prisma.schlafraum.deleteMany({ where: { id: { in: ids }, unterkunftId } })
    return { entfernt: count }
  },
})
