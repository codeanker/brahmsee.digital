import { z } from 'zod'
import prisma from '../../prisma.js'
import { defineProtectedMutateProcedure } from '../../types/defineProcedure.js'
import { programDataSchema } from './program.schema.js'

export const programEditProcedure = defineProtectedMutateProcedure({
  key: 'edit',
  roleIds: ['ADMIN'],
  inputSchema: z.strictObject({
    programId: z.string().uuid(),
    data: programDataSchema,
  }),
  handler: async ({ input: { programId, data } }) => {
    await prisma.programmPunkt.update({
      where: {
        id: programId,
      },
      data: data,
    })
  },
})
