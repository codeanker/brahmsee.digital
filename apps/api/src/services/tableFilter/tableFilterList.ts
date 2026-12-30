import { Role } from '@prisma/client'
import z from 'zod'

import prisma from '../../prisma.js'
import { defineProtectedQueryProcedure } from '../../types/defineProcedure.js'
import { filtersSchema, tableSchema } from './schema.js'

export const tableFilterListProcedure = defineProtectedQueryProcedure({
  key: 'list',
  roleIds: [Role.ADMIN, Role.GLIEDERUNG_ADMIN, Role.USER],
  inputSchema: z.strictObject({ table: tableSchema }),
  async handler({ ctx, input }) {
    const rows = await prisma.tableFilter.findMany({
      where: { accountId: ctx.accountId, table: input.table },
      orderBy: { name: 'asc' },
      select: { id: true, name: true, filters: true },
    })
    return rows.map(({ filters, ...row }) => ({ ...row, filters: filtersSchema.parse(filters) }))
  },
})
