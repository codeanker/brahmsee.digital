import { AccountStatus } from '@prisma/client'
import { TRPCError } from '@trpc/server'
import { z } from 'zod'

import { signAccount } from '../../authentication.js'
import prisma from '../../prisma.js'
import { definePublicMutateProcedure } from '../../types/defineProcedure.js'
import { ladeEigenenAccount } from '../person/personAuthenticatedGet.js'

import { redeemLoginCode } from './loginCode.js'

export const authenticationCodeEinloesenProcedure = definePublicMutateProcedure({
  key: 'codeEinloesen',
  inputSchema: z.strictObject({
    email: z.string().trim().email(),
    code: z.string().regex(/^\d{6}$/),
    angemeldetBleiben: z.boolean(),
  }),
  handler: async ({ input }) => {
    const eingeloest = await redeemLoginCode(input.email, input.code)
    if (eingeloest === null) {
      throw new TRPCError({
        code: 'UNAUTHORIZED',
        message: 'Der Code stimmt nicht oder gilt nicht mehr. Fordere sonst einen neuen an.',
      })
    }

    await prisma.$transaction(async (tx) => {
      const { email, activatedAt } = await tx.account.findUniqueOrThrow({ where: { id: eingeloest.id } })
      // Der Code beweist, dass das Postfach dazugehört. Anmeldungen mit dieser Adresse erscheinen damit im Konto.
      await tx.anmeldung.updateMany({
        where: { accountId: null, person: { email: { equals: email, mode: 'insensitive' } } },
        data: { accountId: eingeloest.id, assignmentCode: null },
      })
      await tx.account.update({
        where: { id: eingeloest.id },
        data: {
          status: AccountStatus.AKTIV,
          activatedAt: activatedAt ?? new Date(),
          activationToken: null,
          lastLoginAt: new Date(),
        },
        select: { id: true },
      })
    })

    return { accessToken: signAccount(eingeloest, input.angemeldetBleiben), account: await ladeEigenenAccount(eingeloest.id) }
  },
})
