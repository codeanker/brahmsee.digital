import { Role } from '@prisma/client'
import { TRPCError } from '@trpc/server'
import z from 'zod'

import prisma from '../../prisma.js'
import { defineProtectedMutateProcedure } from '../../types/defineProcedure.js'
import logActivity from '../../util/activity.js'

export const accountVerwaltungRemoveProcedure = defineProtectedMutateProcedure({
  key: 'verwaltungRemove',
  roleIds: [Role.ADMIN],
  inputSchema: z.strictObject({
    id: z.string().uuid(),
  }),
  async handler({ ctx, input }) {
    if (input.id === ctx.accountId) {
      throw new TRPCError({ code: 'BAD_REQUEST', message: 'Den eigenen Account kannst du nicht löschen.' })
    }
    await prisma.account.delete({ where: { id: input.id }, select: { id: true } })
    await logActivity({
      type: 'DELETE',
      subjectType: 'account',
      subjectId: input.id,
      description: 'Account gelöscht',
      causerId: ctx.accountId,
    })
  },
})
