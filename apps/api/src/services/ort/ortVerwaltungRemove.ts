import { Role } from '@prisma/client'
import { TRPCError } from '@trpc/server'
import z from 'zod'

import prisma from '../../prisma.js'
import { defineProtectedMutateProcedure } from '../../types/defineProcedure.js'

export const ortVerwaltungRemoveProcedure = defineProtectedMutateProcedure({
  key: 'verwaltungRemove',
  roleIds: [Role.ADMIN],
  inputSchema: z.strictObject({
    id: z.string().uuid(),
  }),
  async handler({ input }) {
    const veranstaltungen = await prisma.veranstaltung.count({ where: { ortId: input.id } })
    if (veranstaltungen > 0) {
      throw new TRPCError({ code: 'BAD_REQUEST', message: 'Der Ort wird noch in einer Veranstaltung verwendet.' })
    }
    return prisma.ort.delete({
      where: {
        id: input.id,
      },
      select: {
        id: true,
      },
    })
  },
})
