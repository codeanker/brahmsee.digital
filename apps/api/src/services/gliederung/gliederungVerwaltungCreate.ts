import z from 'zod'

import prisma from '../../prisma.js'
import { defineProtectedMutateProcedure } from '../../types/defineProcedure.js'
import { zEmptyStringAsUndefined } from '../../util/zod.js'
import { requirePlattform } from '../../util/zugriff.js'

const inputSchema = z.strictObject({
  data: z.strictObject({
    name: z.string(),
    edv: z.string(),
    domain: z.string().optional().transform(zEmptyStringAsUndefined),
  }),
})

export const gliederungVerwaltungCreateProcedure = defineProtectedMutateProcedure({
  key: 'verwaltungCreate',
  recht: 'stammdaten.bearbeiten',
  inputSchema,
  async handler(options) {
    requirePlattform(options.ctx, 'stammdaten.bearbeiten')
    return prisma.gliederung.create({
      data: options.input.data,
      select: {
        id: true,
      },
    })
  },
})
