import { Role } from '@prisma/client'
import z from 'zod'

import prisma from '../../prisma.js'
import { defineProtectedQueryProcedure } from '../../types/defineProcedure.js'
import logActivity from '../../util/activity.js'

import { sendMailConfirmEmailRequest } from './helpers/sendMailConfirmEmailRequest.js'

export const accountEmailConfirmRequestProcedure = defineProtectedQueryProcedure({
  key: 'emailConfirmRequest',
  roleIds: [Role.ADMIN],
  inputSchema: z.strictObject({
    accountId: z.string().uuid(),
  }),
  async handler(options) {
    const account = await prisma.account.findUnique({
      where: {
        id: options.input.accountId,
      },
      select: {
        id: true,
        email: true,
        activationToken: true,
        activatedAt: true,
      },
    })
    if (!account || account.email == undefined || account.activationToken == undefined) {
      return {
        error: 'NoAccountFound',
      }
    }
    if (account.activatedAt) {
      return {
        error: 'AccountAlreadyActivated',
      }
    }

    await logActivity({
      type: 'OTHER',
      subjectType: 'account',
      subjectId: options.input.accountId,
      causerId: options.ctx.accountId,
      description: 'Bestätigung der E-Mail angefordert',
    })

    await sendMailConfirmEmailRequest(account.email, account.activationToken)

    return {
      success: true,
    }
  },
})
