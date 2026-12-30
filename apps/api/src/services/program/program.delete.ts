import { z } from 'zod'
import prisma from '../../prisma.js'
import { defineProtectedMutateProcedure } from '../../types/defineProcedure.js'
import { programmVeranstaltungWhere } from './programmVeranstaltungWhere.js'

export const programDeleteProcedure = defineProtectedMutateProcedure({
  key: 'delete',
  recht: 'programm.bearbeiten',
  inputSchema: z.strictObject({
    programId: z.string().uuid(),
  }),
  handler: async ({ ctx, input: { programId } }) => {
    await prisma.programmPunkt.delete({
      where: {
        id: programId,
        veranstaltung: programmVeranstaltungWhere(ctx),
      },
    })
  },
})
