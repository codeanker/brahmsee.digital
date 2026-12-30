import { z } from 'zod'
import prisma from '../../prisma.js'
import { defineProtectedMutateProcedure } from '../../types/defineProcedure.js'
import { programDataSchema } from './program.schema.js'

export const programCreateProcedure = defineProtectedMutateProcedure({
  key: 'create',
  roleIds: ['ADMIN'],
  inputSchema: z.strictObject({
    veranstaltungId: z.string().uuid(),
    data: programDataSchema,
  }),
  handler: async ({ input: { veranstaltungId, data } }) => {
    await prisma.programmPunkt.create({
      data: {
        ...data,
        veranstaltungId: veranstaltungId,
      },
    })
  },
})
