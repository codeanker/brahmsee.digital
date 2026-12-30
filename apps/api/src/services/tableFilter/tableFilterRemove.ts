import { Role } from '@prisma/client'
import { TRPCError } from '@trpc/server'
import z from 'zod'

import prisma from '../../prisma.js'
import { defineProtectedMutateProcedure } from '../../types/defineProcedure.js'

export const tableFilterRemoveProcedure = defineProtectedMutateProcedure({
  key: 'remove',
  roleIds: [Role.ADMIN, Role.GLIEDERUNG_ADMIN, Role.USER],
  inputSchema: z.strictObject({ id: z.string().uuid() }),
  async handler({ ctx, input }) {
    const { count } = await prisma.tableFilter.deleteMany({ where: { id: input.id, accountId: ctx.accountId } })
    if (count === 0) {
      throw new TRPCError({ code: 'NOT_FOUND' })
    }
  },
})
