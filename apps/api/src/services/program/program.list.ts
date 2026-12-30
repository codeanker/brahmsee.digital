import { z } from 'zod'
import prisma from '../../prisma.js'
import { defineProtectedQueryProcedure } from '../../types/defineProcedure.js'
import { visibleVeranstaltungWhere } from '../veranstaltung/veranstaltung.schema.js'

export const programListProcedure = defineProtectedQueryProcedure({
  key: 'list',
  roleIds: ['ADMIN', 'GLIEDERUNG_ADMIN'],
  inputSchema: z.strictObject({
    veranstaltungId: z.string().uuid(),
  }),
  handler: ({ ctx, input }) =>
    prisma.programmPunkt.findMany({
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
    }),
})
