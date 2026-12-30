import { z } from 'zod'
import prisma from '../../prisma.js'
import { defineProtectedMutateProcedure } from '../../types/defineProcedure.js'
import { programDataSchema } from './program.schema.js'
import { programmVeranstaltungWhere } from './programmVeranstaltungWhere.js'

export const programEditProcedure = defineProtectedMutateProcedure({
  key: 'edit',
  recht: 'programm.bearbeiten',
  inputSchema: z.strictObject({
    programId: z.string().uuid(),
    data: programDataSchema,
  }),
  handler: async ({ ctx, input: { programId, data } }) => {
    await prisma.programmPunkt.update({
      where: {
        id: programId,
        veranstaltung: programmVeranstaltungWhere(ctx),
      },
      data: data,
    })
  },
})
