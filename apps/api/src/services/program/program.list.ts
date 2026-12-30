import { z } from 'zod'
import prisma from '../../prisma.js'
import { defineProtectedQueryProcedure } from '../../types/defineProcedure.js'
import { visibleVeranstaltungWhere } from '../veranstaltung/veranstaltung.schema.js'
import { geltungsbereich } from '../../util/zugriff.js'
import { TRPCError } from '@trpc/server'

export const programListProcedure = defineProtectedQueryProcedure({
  key: 'list',
  recht: 'programm.ansehen',
  inputSchema: z.strictObject({
    veranstaltungId: z.string().uuid(),
  }),
  handler: ({ ctx, input }) => {
    const { veranstaltungIds, gliederungIds, plattform } = geltungsbereich(ctx, 'programm.ansehen')
    if (!plattform && gliederungIds.length === 0 && !veranstaltungIds.includes(input.veranstaltungId)) {
      throw new TRPCError({ code: 'NOT_FOUND' })
    }
    return prisma.programmPunkt.findMany({
      where: {
        veranstaltung: { AND: [{ id: input.veranstaltungId }, visibleVeranstaltungWhere(ctx)] },
      },
      select: {
        id: true,
        name: true,
        description: true,
        location: true,
        responsible: true,
        startingAt: true,
        endingAt: true,
      },
      orderBy: {
        startingAt: 'asc',
      },
    })
  },
})
