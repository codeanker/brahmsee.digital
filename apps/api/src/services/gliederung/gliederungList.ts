import { GliederungAccountRole, Prisma, Role } from '@prisma/client'
import z from 'zod'

import prisma from '../../prisma.js'
import { defineProtectedQueryProcedure } from '../../types/defineProcedure.js'
import { calculatePagination, defineQueryResponse, defineTableInput } from '../../types/defineTableProcedure.js'

/** Bestätigte Leitungen, die für die Gliederung anmelden dürfen */
const verantwortlich = {
  role: GliederungAccountRole.DELEGATIONSLEITER,
  confirmedByGliederung: true,
  confirmByGliederungToken: null,
} satisfies Prisma.GliederungToAccountWhereInput

export const gliederungListProcedure = defineProtectedQueryProcedure({
  key: 'list',
  roleIds: [Role.ADMIN],
  inputSchema: defineTableInput({
    filter: {
      search: z.string(),
      verantwortliche: z.enum(['vorhanden', 'fehlt']),
      ausschreibungen: z.enum(['vorhanden', 'fehlt']),
      domain: z.enum(['vorhanden', 'fehlt']),
    },
    orderBy: ['name', 'edv', 'domain', 'unterveranstaltungen__count'],
  }),
  async handler({ input: { pagination, filter, orderBy } }) {
    const some = (value?: 'vorhanden' | 'fehlt') => (value === 'vorhanden' ? 'some' : 'none')
    const contains = { contains: filter?.search?.trim(), mode: 'insensitive' } as const
    const where: Prisma.GliederungWhereInput = {
      OR: filter?.search ? [{ name: contains }, { edv: contains }, { domain: contains }] : undefined,
      GliederungToAccount: filter?.verantwortliche && { [some(filter.verantwortliche)]: verantwortlich },
      unterveranstaltungen: filter?.ausschreibungen && { [some(filter.ausschreibungen)]: {} },
      domain: filter?.domain && (filter.domain === 'fehlt' ? null : { not: null }),
    }

    const total = await prisma.gliederung.count({ where })
    const { pageIndex, pageSize, pages } = calculatePagination(total, pagination)

    const gliederungen = await prisma.gliederung.findMany({
      take: pageSize,
      skip: pageSize * pageIndex,
      where,
      orderBy: [...(orderBy ?? []), { id: 'asc' }],
      select: {
        name: true,
        edv: true,
        domain: true,
        id: true,
        _count: {
          select: { GliederungToAccount: { where: verantwortlich }, unterveranstaltungen: true },
        },
      },
    })

    return defineQueryResponse({ data: gliederungen, total, pagination: { pageIndex, pageSize, pages } })
  },
})
