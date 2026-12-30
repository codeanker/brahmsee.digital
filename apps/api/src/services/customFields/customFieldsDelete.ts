import { z } from 'zod'

import prisma from '../../prisma.js'
import { defineProtectedMutateProcedure } from '../../types/defineProcedure.js'
import { requireManagedUnterveranstaltung } from '../../util/accessScope.js'
import { requireVeranstaltung } from '../../util/zugriff.js'

export const customFieldsVeranstaltungDelete = defineProtectedMutateProcedure({
  key: 'veranstaltungDelete',
  recht: 'einstellungen.bearbeiten',
  inputSchema: z.strictObject({
    veranstaltungId: z.string().uuid(),
    fieldId: z.string().uuid(),
  }),
  async handler({ ctx, input }) {
    requireVeranstaltung(ctx, 'einstellungen.bearbeiten', input.veranstaltungId)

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
  recht: 'einstellungen.bearbeiten',
  inputSchema: z.strictObject({
    unterveranstaltungId: z.string().uuid(),
    fieldId: z.string().uuid(),
  }),
  async handler({ ctx, input }) {
    await requireManagedUnterveranstaltung(ctx, 'einstellungen.bearbeiten', input.unterveranstaltungId)

    await prisma.customField.delete({
      where: {
        id: input.fieldId,
        unterveranstaltungId: input.unterveranstaltungId,
      },
    })
  },
})
