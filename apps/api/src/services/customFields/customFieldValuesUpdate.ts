import { TRPCError } from '@trpc/server'
import { Role } from '@prisma/client'
import z from 'zod'

import prisma from '../../prisma.js'
import { defineProtectedMutateProcedure } from '../../types/defineProcedure.js'
import { customFieldValueSchema, requireAntworten } from '../../types/defineCustomFieldValues.js'
import logActivity from '../../util/activity.js'
import { accessibleAnmeldungWhere, requireFieldsOfUnterveranstaltung } from '../../util/accessScope.js'

export const customFieldValuesUpdate = defineProtectedMutateProcedure({
  key: 'valuesUpdate',
  roleIds: [Role.ADMIN, Role.GLIEDERUNG_ADMIN, Role.USER],
  inputSchema: z.strictObject({
    data: z.array(
      z.strictObject({
        id: z.string().uuid(),
        value: customFieldValueSchema,
      })
    ),
    anmeldungId: z.string().uuid(),
  }),
  async handler({ ctx, input }) {
    const { accountId } = ctx
    const anmeldung = await prisma.anmeldung.findFirst({
      where: { AND: [{ id: input.anmeldungId }, accessibleAnmeldungWhere(ctx, 'bearbeiten')] },
      select: { unterveranstaltungId: true },
    })
    if (!anmeldung) {
      throw new TRPCError({ code: 'NOT_FOUND' })
    }

    const felder = await requireFieldsOfUnterveranstaltung(
      anmeldung.unterveranstaltungId,
      input.data.map(({ id }) => id)
    )
    requireAntworten(
      felder,
      input.data.map(({ id, value }) => ({ fieldId: id, value }))
    )

    const res = await Promise.all(
      input.data.map(async (element) => {
        const existingValues = (
          await prisma.customFieldValue.findMany({
            where: {
              fieldId: element.id,
              anmeldungId: input.anmeldungId,
            },
            select: {
              id: true,
              value: true,
            },
          })
        )[0]

        if (existingValues !== undefined) {
          await prisma.customFieldValue.update({
            where: {
              id: existingValues.id,
            },
            data: {
              value: element.value,
            },
          })
          await logActivity({
            type: 'UPDATE',
            description: 'Benutzerdefinierten Wert aktualisiert',
            subjectType: 'customFieldValues',
            subjectId: existingValues.id,
            causerId: accountId,
            metadata: {
              oldValue: existingValues.value,
              value: element.value,
              fieldId: element.id,
              anmeldungId: input.anmeldungId,
            },
          })
        } else {
          const res = await prisma.customFieldValue.create({
            data: {
              value: element.value,
              fieldId: element.id,
              anmeldungId: input.anmeldungId,
            },
          })
          await logActivity({
            type: 'CREATE',
            description: 'Benutzerdefinierten Wert hinzugefügt',
            subjectType: 'customFieldValues',
            subjectId: res.id,
            causerId: accountId,
            metadata: {
              value: element.value,
              fieldId: element.id,
              anmeldungId: input.anmeldungId,
            },
          })
        }
      })
    )

    return res
  },
})
