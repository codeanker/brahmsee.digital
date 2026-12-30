import z from 'zod'
import { defineProtectedMutateProcedure } from '../../../types/defineProcedure.js'
import { requireManagedUnterveranstaltung } from '../../../util/accessScope.js'
import { TRPCError } from '@trpc/server'
import prisma from '../../../prisma.js'

export const customFieldUnterveranstaltungOrder = defineProtectedMutateProcedure({
  key: 'unterveranstaltungOrder',
  recht: 'einstellungen.bearbeiten',
  inputSchema: z.strictObject({
    unterveranstaltungId: z.string().uuid(),
    fields: z.array(z.string().uuid()),
  }),
  handler: async ({ ctx, input }) => {
    await requireManagedUnterveranstaltung(ctx, 'einstellungen.bearbeiten', input.unterveranstaltungId)

    const fields = await prisma.customField.findMany({
      where: {
        unterveranstaltungId: input.unterveranstaltungId,
        id: {
          in: input.fields,
        },
      },
    })

    if (fields.length !== input.fields.length) {
      throw new TRPCError({
        code: 'BAD_REQUEST',
        message: 'Some supplied fields do not belong to the given unterveranstaltung!',
      })
    }

    await prisma.$transaction(
      input.fields.map((field, index) =>
        prisma.customField.update({
          where: {
            unterveranstaltungId: input.unterveranstaltungId,
            id: field,
          },
          data: {
            order: index + 1,
          },
        })
      )
    )
  },
})
