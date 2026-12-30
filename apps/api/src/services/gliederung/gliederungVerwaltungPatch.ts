import z from 'zod'

import prisma from '../../prisma.js'
import { defineProtectedMutateProcedure } from '../../types/defineProcedure.js'
import { zEmptyStringAsUndefined } from '../../util/zod.js'
import { requirePlattform } from '../../util/zugriff.js'

export const gliederungVerwaltungPatchProcedure = defineProtectedMutateProcedure({
  key: 'verwaltungPatch',
  recht: 'stammdaten.bearbeiten',
  inputSchema: z.strictObject({
    id: z.string().uuid(),
    data: z.strictObject({
      name: z.string(),
      edv: z.string(),
      domain: z.string().optional().transform(zEmptyStringAsUndefined),
    }),
  }),
  async handler({ ctx, input }) {
    requirePlattform(ctx, 'stammdaten.bearbeiten')
    return prisma.gliederung.update({
      data: {
        name: input.data.name,
        edv: input.data.edv,
        // Ein geleertes Feld entfernt die Domain
        domain: input.data.domain ?? null,
      },
      where: {
        id: input.id,
      },
      select: {
        name: true,
        edv: true,
        domain: true,
      },
    })
  },
})
