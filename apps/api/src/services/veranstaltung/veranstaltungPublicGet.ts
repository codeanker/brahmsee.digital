import z from 'zod'

import prisma from '../../prisma.js'
import { definePublicQueryProcedure } from '../../types/defineProcedure.js'
import { gestaltungDerVeranstaltung, gestaltungSelect } from '../unterveranstaltung/gestaltung.js'

export const veranstaltungPublicGetProcedure = definePublicQueryProcedure({
  key: 'publicGet',
  inputSchema: z.string(),
  handler: async ({ input }) => {
    const { seitenstil, farbwelt, zeichnung, art, ...veranstaltung } = await prisma.veranstaltung.findUniqueOrThrow({
      where: {
        publicReadToken: input,
        entwurf: false,
      },
      select: {
        ...gestaltungSelect,
        art: true,
        id: true,
        name: true,
        beginn: true,
        ende: true,
        programmPunkte: {
          select: {
            id: true,
            name: true,
            description: true,
            location: true,
            startingAt: true,
            endingAt: true,
          },
          orderBy: {
            startingAt: 'asc',
          },
        },
      },
    })
    return { ...veranstaltung, gestaltung: gestaltungDerVeranstaltung({ seitenstil, farbwelt, zeichnung, art }) }
  },
})
