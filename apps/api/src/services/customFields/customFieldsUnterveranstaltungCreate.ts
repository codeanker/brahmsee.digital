import { Role } from '@prisma/client'
import { z } from 'zod'

import prisma from '../../prisma.js'
import { defineProtectedMutateProcedure } from '../../types/defineProcedure.js'
import { requireManagedUnterveranstaltung } from '../../util/accessScope.js'

import { customFieldSchema } from './schema/customField.schema.js'

export const customFieldsUnterveranstaltungCreate = defineProtectedMutateProcedure({
  key: 'unterveranstaltungCreate',
  roleIds: [Role.ADMIN, Role.GLIEDERUNG_ADMIN],
  inputSchema: z.strictObject({
    unterveranstaltungId: z.string().uuid(),
    data: customFieldSchema,
  }),
  handler: async ({ ctx, input }) => {
    await requireManagedUnterveranstaltung(ctx, input.unterveranstaltungId)

    return prisma.customField.create({
      data: {
        ...input.data,
        unterveranstaltungId: input.unterveranstaltungId,
      },
    })
  },
})
