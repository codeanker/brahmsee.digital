import { Role } from '@prisma/client'
import { TRPCError } from '@trpc/server'
import { z } from 'zod'

import prisma from '../../prisma.js'
import { defineProtectedQueryProcedure } from '../../types/defineProcedure.js'
import { managedUnterveranstaltungWhere } from '../../util/accessScope.js'

export const customFieldsGet = defineProtectedQueryProcedure({
  key: 'get',
  roleIds: [Role.ADMIN, Role.GLIEDERUNG_ADMIN],
  inputSchema: z.strictObject({
    id: z.string().uuid(),
  }),
  async handler({ ctx, input }) {
    const field = await prisma.customField.findFirst({
      where: {
        id: input.id,
        // Felder der Veranstaltung gelten für alle Ausschreibungen
        OR: [{ veranstaltungId: { not: null } }, { unterveranstaltung: managedUnterveranstaltungWhere(ctx) }],
      },
    })

    if (field === null) {
      throw new TRPCError({
        code: 'NOT_FOUND',
      })
    }

    return field
  },
})
