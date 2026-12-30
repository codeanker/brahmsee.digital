import { Prisma } from '@prisma/client'
import { z } from 'zod'
import prisma from '../../prisma.js'
import { defineProtectedQueryProcedure } from '../../types/defineProcedure.js'
import { managedUnterveranstaltungWhere } from '../../util/accessScope.js'
import { dayRange } from '../../util/dayRange.js'
import { calculatePagination, defineQueryResponse, defineTableInput } from '../../types/defineTableProcedure.js'

const filterSchema = z.discriminatedUnion('type', [
  z.strictObject({
    type: z.literal('veranstaltung'),
    veranstaltungId: z.string().uuid(),
  }),
  z.strictObject({
    type: z.literal('unterveranstaltung'),
    unterveranstaltungId: z.string().uuid(),
  }),
])

type FilterSchema = z.infer<typeof filterSchema>

function getSection(filter: FilterSchema): Prisma.AnmeldungLinkWhereInput {
  if (filter.type === 'veranstaltung') {
    return {
      unterveranstaltung: {
        veranstaltungId: filter.veranstaltungId,
      },
    }
  } else if (filter.type === 'unterveranstaltung') {
    return {
      unterveranstaltungId: filter.unterveranstaltungId,
    }
  }
  throw new Error('Invalid filter type')
}

export const anmeldungLinkListProcedure = defineProtectedQueryProcedure({
  key: 'list',
  recht: 'einstellungen.ansehen',
  inputSchema: z.strictObject({
    section: filterSchema,
    table: defineTableInput({
      filter: {
        status: z.enum(['used', 'unused']),
        comment: z.string(),
        ausschreibung: z.array(z.string().uuid()),
        createdAt: z.tuple([z.date(), z.date()]),
      },
      orderBy: ['comment', 'createdAt', 'usedAt', 'createdBy_person_lastname', 'unterveranstaltung_gliederung_name'],
    }),
  }),
  async handler({ ctx, input }) {
    const where: Prisma.AnmeldungLinkWhereInput = {
      AND: [
        getSection(input.section),
        { unterveranstaltung: managedUnterveranstaltungWhere(ctx, 'einstellungen.ansehen') },
        { unterveranstaltungId: input.table.filter?.ausschreibung && { in: input.table.filter.ausschreibung } },
      ],
      createdAt: input.table.filter?.createdAt && dayRange(input.table.filter.createdAt),
    }
    if (input.table.filter?.status === 'used') {
      where.NOT = [{ usedAt: null }]
    } else if (input.table.filter?.status === 'unused') {
      where.usedAt = null
    }

    if (input.table.filter?.comment) {
      where.comment = { contains: input.table.filter.comment, mode: 'insensitive' }
    }

    const total = await prisma.anmeldungLink.count({ where })
    const { pageIndex, pageSize, pages } = calculatePagination(total, input.table.pagination)

    const result = await prisma.anmeldungLink.findMany({
      take: pageSize,
      skip: pageSize * pageIndex,
      where,
      // Zuletzt erstellte Links zuerst, auch bei gleichen Werten in der gewählten Spalte
      orderBy: [...(input.table.orderBy ?? []), { createdAt: 'desc' }],
      select: {
        id: true,
        createdAt: true,
        usedAt: true,
        comment: true,
        accessToken: true,
        createdBy: {
          select: {
            person: {
              select: {
                firstname: true,
                lastname: true,
              },
            },
          },
        },
        unterveranstaltung: {
          select: {
            id: true,
            gliederung: {
              select: {
                name: true,
              },
            },
            veranstaltung: {
              select: {
                hostname: {
                  select: {
                    hostname: true,
                  }
                }
              }
            }
          },
        },
        anmeldung: {
          select: {
            id: true,
            createdAt: true,
            person: {
              select: {
                firstname: true,
                lastname: true,
              },
            },
          },
        },
      },
    })

    return defineQueryResponse({ data: result, total, pagination: { pageIndex, pageSize, pages } })
  },
})
