import { AccountStatus, Prisma, Role } from '@prisma/client'
import z from 'zod'

import prisma from '../../prisma.js'
import { defineProtectedQueryProcedure } from '../../types/defineProcedure.js'
import { dayRange } from '../../util/dayRange.js'
import { personSearchWhere } from '../../util/personSearch.js'
import { calculatePagination, defineQueryResponse, defineTableInput } from '../../types/defineTableProcedure.js'

function mitRolle(rolle: string): Prisma.AccountWhereInput {
  if (rolle === 'ADMIN') return { role: 'ADMIN' }
  if (rolle === 'USER') return { role: 'USER', rollen: { none: {} } }
  return {
    role: { not: 'ADMIN' },
    OR: [
      { rollen: { some: { rolleId: rolle } } },
      { GliederungToAccount: { some: { rolleId: rolle, confirmedByGliederung: true } } },
    ],
  }
}

export const accountVerwaltungListProcedure = defineProtectedQueryProcedure({
  key: 'verwaltungList',
  roleIds: [Role.ADMIN],
  inputSchema: defineTableInput({
    filter: {
      search: z.string(),
      status: z.array(z.nativeEnum(AccountStatus)),
      /** System Admin, Benutzer ohne weitere Rolle oder die ID einer Rolle */
      rolle: z.array(z.union([z.enum(['ADMIN', 'USER']), z.string().uuid()])),
      activatedAt: z.tuple([z.date(), z.date()]),
      login: z.enum(['passwort', 'isc']),
    },
    orderBy: ['person_lastname', 'email', 'role', 'status', 'activatedAt'],
  }),
  handler: async ({ input: { filter, pagination, orderBy } }) => {
    const where: Prisma.AccountWhereInput = {
      status: filter?.status && { in: filter.status },
      AND: filter?.rolle && { OR: filter.rolle.map(mitRolle) },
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
          where: { confirmedByGliederung: true },
          select: { rolle: { select: { name: true } } },
        },
        rollen: { orderBy: { id: 'asc' }, select: { rolle: { select: { name: true } } } },
      },
    })

    // Die Kennung aus dem ISC braucht niemand im Browser
    const data = accounts.map(({ dlrgOauthId, rollen, GliederungToAccount, ...account }) => ({
      ...account,
      isc: dlrgOauthId !== null,
      rollen: [...new Set([...rollen, ...GliederungToAccount].map(({ rolle }) => rolle.name))],
    }))

    return defineQueryResponse({ data, total, pagination: { pageIndex, pageSize, pages } })
  },
})
