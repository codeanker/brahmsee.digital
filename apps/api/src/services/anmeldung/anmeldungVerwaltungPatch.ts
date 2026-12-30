import z from 'zod'

import prisma from '../../prisma.js'
import { defineProtectedMutateProcedure } from '../../types/defineProcedure.js'
import { requireManagedAnmeldung } from '../../util/accessScope.js'

export const anmeldungVerwaltungPatchProcedure = defineProtectedMutateProcedure({
  key: 'verwaltungPatch',
  recht: 'anmeldungen.bearbeiten',
  inputSchema: z.strictObject({
    id: z.string().uuid(),
    data: z.strictObject({
      comment: z.string().optional(),
    }),
  }),
  async handler(options) {
    await requireManagedAnmeldung(options.ctx, 'anmeldungen.bearbeiten', options.input.id)

    return prisma.anmeldung.update({
      where: {
        id: options.input.id,
      },
      data: options.input.data,
      select: {
        id: true,
      },
    })
  },
})
