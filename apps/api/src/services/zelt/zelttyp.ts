import { TRPCError } from '@trpc/server'
import z from 'zod'

import prisma from '../../prisma.js'
import { defineProtectedMutateProcedure, defineProtectedQueryProcedure } from '../../types/defineProcedure.js'
import { heute, requirePlattform } from '../../util/zugriff.js'

const recht = 'stammdaten.bearbeiten'

export const zelttypenProcedure = defineProtectedQueryProcedure({
  key: 'typen',
  recht: 'stammdaten.ansehen',
  inputSchema: z.void(),
  async handler() {
    const typen = await prisma.zelttyp.findMany({
      orderBy: [{ plaetze: 'asc' }, { name: 'asc' }],
      include: { _count: { select: { bestaende: true } } },
    })
    return typen.map(({ _count, ...typ }) => ({ ...typ, verwendet: _count.bestaende > 0 }))
  },
})

/** Legt einen Zelttyp an oder ändert ihn. Aufgestellte Zelte künftiger Veranstaltungen bekommen die neuen Plätze. */
export const zelttypSpeichernProcedure = defineProtectedMutateProcedure({
  key: 'typSpeichern',
  recht,
  inputSchema: z.strictObject({
    id: z.string().uuid().optional(),
    data: z.strictObject({
      name: z.string().trim().min(1).max(50),
      plaetze: z.number().int().min(1).max(200),
      flaeche: z.number().min(0).max(1000),
      gewicht: z.number().int().min(0).max(5000),
    }),
  }),
  async handler({ ctx, input: { id, data } }) {
    requirePlattform(ctx, recht)
    const gleich = await prisma.zelttyp.findUnique({ where: { name: data.name }, select: { id: true } })
    if (gleich !== null && gleich.id !== id) {
      throw new TRPCError({ code: 'BAD_REQUEST', message: 'Einen Zelttyp mit diesem Namen gibt es schon.' })
    }
    if (id === undefined) return prisma.zelttyp.create({ data, select: { id: true } })
    return prisma.$transaction(async (tx) => {
      await tx.schlafraum.updateMany({
        where: { zeltbestand: { zelttypId: id }, unterkunft: { veranstaltung: { ende: { gte: heute() } } } },
        data: { plaetze: data.plaetze },
      })
      return tx.zelttyp.update({ where: { id }, data, select: { id: true } })
    })
  },
})

export const zelttypRemoveProcedure = defineProtectedMutateProcedure({
  key: 'typRemove',
  recht,
  inputSchema: z.strictObject({ id: z.string().uuid() }),
  async handler({ ctx, input: { id } }) {
    requirePlattform(ctx, recht)
    if ((await prisma.zeltbestand.count({ where: { zelttypId: id } })) > 0) {
      throw new TRPCError({ code: 'BAD_REQUEST', message: 'Von diesem Typ gibt es noch Zelte im Bestand.' })
    }
    await prisma.zelttyp.delete({ where: { id } })
  },
})
