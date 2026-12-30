import { Role } from '@prisma/client'
import z from 'zod'

import prisma from '../../prisma.js'
import { defineProtectedMutateProcedure } from '../../types/defineProcedure.js'
import { filtersSchema, tableSchema } from './schema.js'

/** Speichert einen Filter. Gibt es den Namen für diese Tabelle schon, wird er ersetzt. */
export const tableFilterSaveProcedure = defineProtectedMutateProcedure({
  key: 'save',
  roleIds: [Role.ADMIN, Role.GLIEDERUNG_ADMIN, Role.USER],
  inputSchema: z.strictObject({
    table: tableSchema,
    name: z.string().trim().min(1).max(60),
    filters: filtersSchema.min(1),
  }),
  handler({ ctx, input: { table, name, filters } }) {
    return prisma.tableFilter.upsert({
      where: { accountId_table_name: { accountId: ctx.accountId, table, name } },
      create: { accountId: ctx.accountId, table, name, filters },
      update: { filters },
      select: { id: true },
    })
  },
})
