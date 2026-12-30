import { TRPCError } from '@trpc/server'
import { z } from 'zod'
import prisma from '../../prisma.js'
import { defineProtectedMutateProcedure } from '../../types/defineProcedure.js'
import { requestAccess } from './helpers.js'

export const requestGliederungAccessCreateProcedure = defineProtectedMutateProcedure({
  key: 'requestGliederungAdminCreate',
  roleIds: ['USER'],
  ohneZugriff: true,
  inputSchema: z.strictObject({
    gliederungId: z.string().uuid(),
  }),
  handler: async ({ ctx, input }) => {
    const existing = await prisma.gliederungToAccount.findFirst({
      where: {
        accountId: ctx.accountId,
        gliederungId: input.gliederungId,
      },
    })
    if (existing !== null) {
      throw new TRPCError({
        code: 'FORBIDDEN',
        message: 'Für diese Gliederung hast du schon angefragt.',
      })
    }

    const gliederung = await prisma.gliederung.findUniqueOrThrow({
      where: {
        id: input.gliederungId,
      },
      select: {
        id: true,
        name: true,
        domain: true,
      },
    })

    await requestAccess(ctx.accountId, gliederung)
  },
})
