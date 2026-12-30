import { z } from 'zod'
import { defineProtectedQueryProcedure } from '../../types/defineProcedure.js'
import prisma from '../../prisma.js'
import { programmVeranstaltungWhere } from './programmVeranstaltungWhere.js'

export const programSearchLocationProcedure = defineProtectedQueryProcedure({
  key: 'searchLocation',
  recht: 'programm.bearbeiten',
  inputSchema: z.string(),
  handler: async ({ ctx, input }) => {
    const results = await prisma.programmPunkt.findMany({
      where: {
        veranstaltung: programmVeranstaltungWhere(ctx),
        location: {
          contains: input,
          mode: 'insensitive',
        },
      },
      distinct: ['location'],
      select: {
        location: true,
      },
    })

    return results.map((row) => row.location)
  },
})

export const programSearchResponsiblesProcedure = defineProtectedQueryProcedure({
  key: 'searchResponsibles',
  recht: 'programm.bearbeiten',
  inputSchema: z.string(),
  handler: async ({ ctx, input }) => {
    const results = await prisma.programmPunkt.findMany({
      where: {
        veranstaltung: programmVeranstaltungWhere(ctx),
        responsible: {
          contains: input,
          mode: 'insensitive',
        },
      },
      distinct: ['responsible'],
      select: {
        responsible: true,
      },
    })

    return results.map((row) => row.responsible)
  },
})
