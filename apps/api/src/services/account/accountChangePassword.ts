import { Role } from '@prisma/client'
import { TRPCError } from '@trpc/server'
import { z } from 'zod'

import prisma from '../../prisma.js'
import { defineProtectedMutateProcedure } from '../../types/defineProcedure.js'
import logActivity from '../../util/activity.js'

import { hashPassword, passwordMatches } from '@codeanker/authentication'
import { isStrongPassword } from '@codeanker/helpers'

export const accountChangePasswordProcedure = defineProtectedMutateProcedure({
  key: 'changePassword',
  roleIds: [Role.ADMIN, Role.GLIEDERUNG_ADMIN],
  inputSchema: z.strictObject({
    id: z.string().uuid(),
    password_old: z.string(),
    password: z.string(),
    password_confirm: z.string(),
  }),
  async handler(options) {
    const isOwnAccount = options.ctx.accountId === options.input.id
    if (!isOwnAccount && options.ctx.account.role !== Role.ADMIN) {
      throw new TRPCError({ code: 'FORBIDDEN' })
    }

    const { password } = await prisma.account.findUniqueOrThrow({
      where: {
        id: options.input.id,
      },
      select: {
        password: true,
      },
    })

    if (isOwnAccount && !(await passwordMatches(password, options.input.password_old))) {
      throw new TRPCError({
        code: 'UNAUTHORIZED',
        message: 'You must enter your old password to change it!',
      })
    }

    if (options.input.password !== options.input.password_confirm) {
      throw new TRPCError({
        code: 'BAD_REQUEST',
        message: 'Password must be confirmed and match!',
      })
    }

    if (!isStrongPassword(options.input.password)) {
      throw new TRPCError({
        code: 'BAD_REQUEST',
        message: 'Password must fulfill the security requirements!',
      })
    }

    await prisma.account.update({
      where: {
        id: options.input.id,
      },
      data: {
        password: await hashPassword(options.input.password),
      },
    })

    await logActivity({
      type: 'UPDATE',
      subjectType: 'account',
      subjectId: options.input.id,
      causerId: options.ctx.accountId,
      description: 'Passwort geändert',
    })
  },
})
