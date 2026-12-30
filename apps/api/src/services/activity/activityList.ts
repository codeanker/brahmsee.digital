import { ActivityType, Prisma, Role } from '@prisma/client'
import z from 'zod'

import prisma from '../../prisma.js'
import { defineProtectedQueryProcedure } from '../../types/defineProcedure.js'
import { dayRange } from '../../util/dayRange.js'
import { personSearchWhere } from '../../util/personSearch.js'
import { getSubjectNames } from './subjectNames.js'
import { calculatePagination, defineQueryResponse, defineTableInput } from '../../types/defineTableProcedure.js'

export const activityListProcedure = defineProtectedQueryProcedure({
  key: 'list',
  roleIds: [Role.ADMIN],
  inputSchema: defineTableInput({
    filter: {
      description: z.string(),
      createdAt: z.tuple([z.date(), z.date()]),
      type: z.array(z.nativeEnum(ActivityType)),
      subjectType: z.array(z.string()),
      causer: z.string(),
    },
    orderBy: ['createdAt', 'type', 'subjectType', 'causer_person_lastname'],
  }),
  handler: async ({ input: { pagination, filter, orderBy } }) => {
    const where: Prisma.ActivityWhereInput = {
      description: filter?.description ? { contains: filter.description.trim(), mode: 'insensitive' } : undefined,
      createdAt: filter?.createdAt && dayRange(filter.createdAt),
      type: filter?.type && { in: filter.type },
      subjectType: filter?.subjectType && { in: filter.subjectType },
      causer: filter?.causer ? { person: personSearchWhere(filter.causer) } : undefined,
    }

    const total = await prisma.activity.count({ where })
    const { pageIndex, pageSize, pages } = calculatePagination(total, pagination)

    const activities = await prisma.activity.findMany({
      take: pageSize,
      skip: pageSize * pageIndex,
      where,
      orderBy,
      select: {
        causer: {
          select: {
            person: {
              select: {
                firstname: true,
                lastname: true,
              },
            },
          },
        },
        subjectId: true,
        subjectType: true,
        createdAt: true,
        type: true,
        description: true,
      },
    })

    const names = await getSubjectNames(activities)
    const data = activities.map((activity) => {
      const subject = activity.subjectId === null ? undefined : names.get(activity.subjectId)
      return { ...activity, subjectName: subject?.name ?? null, veranstaltungId: subject?.veranstaltungId ?? null }
    })

    return defineQueryResponse({ data, total, pagination: { pageIndex, pageSize, pages } })
  },
})

export const activityCompleteSubjectsProcedure = defineProtectedQueryProcedure({
  key: 'listSubjectTypes',
  inputSchema: z.void(),
  roleIds: [Role.ADMIN],
  handler: async () => {
    const result = await prisma.activity.findMany({
      distinct: ['subjectType'],
      select: {
        subjectType: true,
      },
    })

    return result.map((r) => r.subjectType)
  },
})
