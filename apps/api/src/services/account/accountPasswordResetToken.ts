import z from 'zod'

import prisma from '../../prisma.js'
import { definePublicQueryProcedure } from '../../types/defineProcedure.js'

import { validPasswordToken } from './helpers/passwordToken.js'

export const accountPasswordResetValidateProcedure = definePublicQueryProcedure({
  key: 'validatePasswordResetToken',
  inputSchema: z.strictObject({
    token: z.string(),
  }),
  handler: async ({ input }) => (await prisma.account.count({ where: validPasswordToken(input.token) })) > 0,
})
