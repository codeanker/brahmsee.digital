import { Role } from '@prisma/client'
import z from 'zod'

import prisma from '../../prisma.js'
import { defineProtectedMutateProcedure } from '../../types/defineProcedure.js'
import { requireBestaetigt } from './requireBestaetigt.js'

/**
 * Hakt Personen ab oder nimmt den Haken zurück. Wer schon abgehakt ist, behält die Uhrzeit, auch wenn zwei Geräte
 * gleichzeitig abhaken.
 */
export const anwesenheitAbhakenProcedure = defineProtectedMutateProcedure({
  key: 'abhaken',
  roleIds: [Role.ADMIN, Role.GLIEDERUNG_ADMIN],
  inputSchema: z.strictObject({
    anmeldungIds: z.array(z.string().uuid()).min(1).max(1000),
    da: z.boolean(),
  }),
  async handler({ ctx, input }) {
    const ids = await requireBestaetigt(ctx, input.anmeldungIds)

    await prisma.$transaction(async (tx) => {
      await tx.anwesenheit.createMany({ data: ids.map((anmeldungId) => ({ anmeldungId })), skipDuplicates: true })
      const where = { anmeldungId: { in: ids }, daSeit: input.da ? null : { not: null } }
      const geaendert = await tx.anwesenheit.findMany({ where, select: { anmeldungId: true } })
      await tx.anwesenheit.updateMany({
        where,
        data: input.da ? { daSeit: new Date(), abgehaktVonId: ctx.accountId } : { daSeit: null, abgehaktVonId: null },
      })
      await tx.activity.createMany({
        data: geaendert.map(({ anmeldungId }) => ({
          type: 'UPDATE' as const,
          description: input.da ? 'Vor Ort abgehakt' : 'Haken bei der Anwesenheit entfernt',
          subjectType: 'anmeldung',
          subjectId: anmeldungId,
          causerId: ctx.accountId,
        })),
      })
    })
  },
})
