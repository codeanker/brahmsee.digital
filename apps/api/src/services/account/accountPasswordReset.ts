import { TRPCError } from '@trpc/server'
import z from 'zod'

import { hashPassword } from '@codeanker/authentication'
import { isStrongPassword } from '@codeanker/helpers'

import prisma from '../../prisma.js'
import { definePublicMutateProcedure } from '../../types/defineProcedure.js'

import { validPasswordToken } from './helpers/passwordToken.js'

export const accountPasswordResetProcedure = definePublicMutateProcedure({
  key: 'resetPassword',
  inputSchema: z.strictObject({
    token: z.string(),
    password: z.string(),
  }),
  async handler({ input }) {
    if (!isStrongPassword(input.password)) {
      throw new TRPCError({ code: 'BAD_REQUEST', message: 'Das Passwort ist zu einfach.' })
    }

    const account = await prisma.account.findUnique({
      where: validPasswordToken(input.token),
      select: {
        id: true,
        status: true,
        role: true,
        activatedAt: true,
        _count: { select: { GliederungToAccount: { where: { confirmedByGliederung: true } }, rollen: true } },
      },
    })
    if (account === null) {
      throw new TRPCError({ code: 'BAD_REQUEST', message: 'Der Link gilt nicht mehr. Fordere einen neuen an.' })
    }

    // Der Link kam per E-Mail und bestätigt damit die Adresse. Die Rolle muss trotzdem jemand freigegeben haben.
    const freigegeben =
      account.role === 'USER' ||
      account._count.rollen > 0 ||
      (account.role === 'GLIEDERUNG_ADMIN' && account._count.GliederungToAccount > 0)

    await prisma.account.update({
      where: { id: account.id, passwordResetToken: input.token },
      data: {
        password: await hashPassword(input.password),
        passwordResetToken: null,
        passwordResetExpiresAt: null,
        status: account.status === 'OFFEN' && freigegeben ? 'AKTIV' : account.status,
        activatedAt: account.activatedAt ?? new Date(),
        activationToken: null,
      },
    })
  },
})
