import { TRPCError } from '@trpc/server'
import { z } from 'zod'
import prisma from '../../prisma.js'
import { definePublicMutateProcedure } from '../../types/defineProcedure.js'
import logActivity from '../../util/activity.js'
import { giveVerwaltungszugang, removeVerwaltungszugang } from '../account/helpers/zugang.js'
import { sendAccessDecision } from './helpers.js'

export const requestGliederungAdminConfirmProcedure = definePublicMutateProcedure({
  key: 'requestGliederungAdminConfirm',
  inputSchema: z.strictObject({
    token: z.string().uuid(),
    decision: z.boolean(),
  }),
  handler: async ({ ctx, input: { token, decision } }) => {
    const request = await prisma.gliederungToAccount.findFirst({
      where: {
        confirmByGliederungToken: token,
      },
      select: {
        id: true,
        accountId: true,
        account: {
          select: {
            email: true,
          },
        },
        gliederung: {
          select: {
            name: true,
          },
        },
      },
    })
    if (request === null) {
      throw new TRPCError({
        code: 'NOT_FOUND',
      })
    }

    if (!decision) {
      await prisma.$transaction(async (tx) => {
        await tx.gliederungToAccount.delete({
          where: {
            id: request.id,
          },
        })
        await removeVerwaltungszugang(tx, request.accountId)
      })

      await logActivity({
        type: 'DELETE',
        subjectType: 'gliederungtoaccount',
        subjectId: `${request.id}`,
        description: `Eine Zugriffsanfrage auf die Gliederung ${request.gliederung.name} wurde abgelehnt.`,
        causerId: ctx.accountId,
      })
    } else {
      await prisma.$transaction(async (tx) => {
        await tx.gliederungToAccount.updateMany({
          where: {
            confirmByGliederungToken: token,
          },
          data: {
            confirmByGliederungToken: null,
            confirmedByGliederung: true,
            confirmedAt: new Date(),
          },
        })
        await giveVerwaltungszugang(tx, request.accountId)
      })

      await logActivity({
        type: 'UPDATE',
        subjectType: 'account',
        subjectId: request.accountId,
        description: `Account ${request.account.email} ist jetzt Gliederungsadmin der Gliederung ${request.gliederung.name}`,
        causerId: ctx.accountId,
      })
    }

    await sendAccessDecision(request.accountId, request.gliederung.name, decision)

    return decision
  },
})
