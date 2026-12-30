import z from 'zod'

import prisma from '../../prisma.js'
import { definePublicMutateProcedure } from '../../types/defineProcedure.js'

export const accountEmailConfirmProcedure = definePublicMutateProcedure({
  key: 'emailConfirm',
  inputSchema: z.strictObject({
    activationToken: z.string(),
  }),
  async handler(options) {
    const account = await prisma.account.findUnique({
      where: {
        activationToken: options.input.activationToken,
      },
      select: {
        id: true,
        role: true,
        activatedAt: true,
        status: true,
      },
    })

    if (!account) {
      return {
        status: 'InvalidLink',
      }
    }

    await prisma.account.update({
      where: {
        id: account.id,
      },
      data: {
        // Ein deaktivierter oder schon freigegebener Account behält seinen Status
        status: account.status === 'OFFEN' && account.role === 'USER' ? 'AKTIV' : account.status,
        activatedAt: new Date(),
        activationToken: null,
      },
    })

    return {
      status: 'AccountActivated',
    }
  },
})
