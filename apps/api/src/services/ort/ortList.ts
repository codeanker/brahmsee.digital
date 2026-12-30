import { type Prisma } from '@prisma/client'
import z from 'zod'

import prisma from '../../prisma.js'
import { defineProtectedQueryProcedure } from '../../types/defineProcedure.js'
import { calculatePagination, defineQueryResponse, defineTableInput } from '../../types/defineTableProcedure.js'

const select = {
  id: true,
  name: true,
  address: {
    select: {
      zip: true,
      country: true,
      city: true,
      street: true,
      streetNumber: true,
    },
  },
  _count: { select: { Veranstaltung: true } },
} satisfies Prisma.OrtSelect

export const ortListProcedure = defineProtectedQueryProcedure({
  key: 'list',
  recht: 'stammdaten.ansehen',
  inputSchema: z.void(),
  handler() {
    return prisma.ort.findMany({
      select,
    })
  },
})

export const ortTableProcedure = defineProtectedQueryProcedure({
  key: 'table',
  recht: 'stammdaten.ansehen',
  inputSchema: defineTableInput({
    filter: {
      search: z.string(),
      veranstaltungen: z.enum(['vorhanden', 'fehlt']),
    },
    orderBy: ['name', 'address_city'],
  }),
  async handler({ input: { pagination, filter, orderBy } }) {
    const contains = { contains: filter?.search?.trim(), mode: 'insensitive' } as const
    const where: Prisma.OrtWhereInput = {
      OR: filter?.search
        ? [{ name: contains }, { address: { OR: [{ street: contains }, { zip: contains }, { city: contains }] } }]
        : undefined,
      Veranstaltung: filter?.veranstaltungen && {
        [filter.veranstaltungen === 'vorhanden' ? 'some' : 'none']: {},
      },
    }

    const total = await prisma.ort.count({ where })
    const { pageIndex, pageSize, pages } = calculatePagination(total, pagination)

    const orte = await prisma.ort.findMany({
      take: pageSize,
      skip: pageSize * pageIndex,
      where,
      orderBy: [...(orderBy ?? []), { id: 'asc' }],
      select,
    })

    return defineQueryResponse({ data: orte, total, pagination: { pageIndex, pageSize, pages } })
  },
})
