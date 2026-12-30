import { Role } from '@prisma/client'
import { z } from 'zod'

import prisma from '../../prisma.js'
import { defineProtectedMutateProcedure } from '../../types/defineProcedure.js'
import { requireManagedCustomField } from '../../util/accessScope.js'
import { customFieldSchema } from './schema/customField.schema.js'

export const customFieldsUpdate = defineProtectedMutateProcedure({
  key: 'update',
  roleIds: [Role.ADMIN, Role.GLIEDERUNG_ADMIN],
  inputSchema: z.strictObject({
    fieldId: z.string().uuid(),
    data: customFieldSchema,
  }),
  async handler({ ctx, input }) {
    await requireManagedCustomField(ctx, input.fieldId)

    return await prisma.customField.update({
      where: {
        id: input.fieldId,
      },
      data: {
        ...input.data,
      },
    })
  },
})
