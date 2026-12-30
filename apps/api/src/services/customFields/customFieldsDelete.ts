import { Role } from '@prisma/client'
import { z } from 'zod'

import prisma from '../../prisma.js'
import { defineProtectedMutateProcedure } from '../../types/defineProcedure.js'
import { requireManagedUnterveranstaltung } from '../../util/accessScope.js'

export const customFieldsVeranstaltungDelete = defineProtectedMutateProcedure({
  key: 'veranstaltungDelete',
  roleIds: [Role.ADMIN],
  inputSchema: z.strictObject({
    veranstaltungId: z.string().uuid(),
    fieldId: z.string().uuid(),
  }),
  async handler({ input }) {
    await prisma.customField.delete({
      where: {
        id: input.fieldId,
        veranstaltungId: input.veranstaltungId,
      },
    })
  },
})

export const customFieldsUnterveranstaltungDelete = defineProtectedMutateProcedure({
  key: 'unterveranstaltungDelete',
  roleIds: [Role.ADMIN, Role.GLIEDERUNG_ADMIN],
  inputSchema: z.strictObject({
    unterveranstaltungId: z.string().uuid(),
    fieldId: z.string().uuid(),
  }),
  async handler({ ctx, input }) {
    await requireManagedUnterveranstaltung(ctx, input.unterveranstaltungId)

    await prisma.customField.delete({
      where: {
        id: input.fieldId,
        unterveranstaltungId: input.unterveranstaltungId,
      },
    })
  },
})
