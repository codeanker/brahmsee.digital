import { z } from 'zod'
import prisma from '../../prisma.js'
import { defineProtectedMutateProcedure } from '../../types/defineProcedure.js'
import { programDataSchema } from './program.schema.js'
import { requireVeranstaltung } from '../../util/zugriff.js'

export const programCreateProcedure = defineProtectedMutateProcedure({
  key: 'create',
  recht: 'programm.bearbeiten',
  inputSchema: z.strictObject({
    veranstaltungId: z.string().uuid(),
    data: programDataSchema,
  }),
  handler: async ({ ctx, input: { veranstaltungId, data } }) => {
    requireVeranstaltung(ctx, 'programm.bearbeiten', veranstaltungId)
    await prisma.programmPunkt.create({
      data: {
        ...data,
        veranstaltungId: veranstaltungId,
      },
    })
  },
})
