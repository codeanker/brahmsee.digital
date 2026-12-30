import { AccountStatus, Prisma, Role } from '@prisma/client'
import z from 'zod'

import prisma from '../../prisma.js'
import { defineProtectedQueryProcedure } from '../../types/defineProcedure.js'
import { dayRange } from '../../util/dayRange.js'
import { personSearchWhere } from '../../util/personSearch.js'
import { calculatePagination, defineQueryResponse, defineTableInput } from '../../types/defineTableProcedure.js'

export const accountVerwaltungListProcedure = defineProtectedQueryProcedure({
  key: 'verwaltungList',
  roleIds: [Role.ADMIN],
  inputSchema: defineTableInput({
    filter: {
      search: z.string(),
      status: z.array(z.nativeEnum(AccountStatus)),
      role: z.array(z.nativeEnum(Role)),
      activatedAt: z.tuple([z.date(), z.date()]),
      login: z.enum(['passwort', 'isc']),
    },
    orderBy: ['person_lastname', 'email', 'role', 'status', 'activatedAt'],
  }),
  handler: async ({ input: { filter, pagination, orderBy } }) => {
    const where: Prisma.AccountWhereInput = {
      status: filter?.status && { in: filter.status },
      role: filter?.role && { in: filter.role },
      activatedAt: filter?.activatedAt && dayRange(filter.activatedAt),
      dlrgOauthId: filter?.login && (filter.login === 'isc' ? { not: null } : null),
      OR: filter?.search
        ? [
            { email: { contains: filter.search.trim(), mode: 'insensitive' } },
            { person: personSearchWhere(filter.search) },
          ]
        : undefined,
    }

    const total = await prisma.account.count({ where })
    const { pageIndex, pageSize, pages } = calculatePagination(total, pagination)

    const accounts = await prisma.account.findMany({
      take: pageSize,
      skip: pageSize * pageIndex,
      where,
      orderBy: [...(orderBy ?? []), { id: 'asc' }],
      select: {
        id: true,
        email: true,
        activatedAt: true,
        status: true,
        dlrgOauthId: true,
        role: true,
        zugang: true,
        personId: true,
        person: {
          select: {
            firstname: true,
            lastname: true,
            photoId: true,
          },
        },
        GliederungToAccount: {
          select: {
            role: true,
            gliederung: {
              select: {
                name: true,
              },
            },
          },
        },
      },
    })

    // Die Kennung aus dem ISC braucht niemand im Browser
    const data = accounts.map(({ dlrgOauthId, ...account }) => ({ ...account, isc: dlrgOauthId !== null }))

    return defineQueryResponse({ data, total, pagination: { pageIndex, pageSize, pages } })
  },
})
