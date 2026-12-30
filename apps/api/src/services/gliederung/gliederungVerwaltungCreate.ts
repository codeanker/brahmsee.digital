import { Role } from '@prisma/client'
import z from 'zod'

import prisma from '../../prisma.js'
import { defineProtectedMutateProcedure } from '../../types/defineProcedure.js'
import { zEmptyStringAsUndefined } from '../../util/zod.js'

const inputSchema = z.strictObject({
  data: z.strictObject({
    name: z.string(),
    edv: z.string(),
    domain: z.string().optional().transform(zEmptyStringAsUndefined),
  }),
})

export const gliederungVerwaltungCreateProcedure = defineProtectedMutateProcedure({
  key: 'verwaltungCreate',
  roleIds: [Role.ADMIN],
  inputSchema,
  async handler(options) {
    return prisma.gliederung.create({
      data: options.input.data,
      select: {
        id: true,
      },
    })
  },
})
