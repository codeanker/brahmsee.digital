import { Role, UnterveranstaltungType, type AnmeldungStatus, type Prisma } from '@prisma/client'
import z from 'zod'

import prisma from '../../prisma.js'
import { defineProtectedQueryProcedure } from '../../types/defineProcedure.js'
import { calculatePagination, defineQueryResponse, defineTableInput } from '../../types/defineTableProcedure.js'
import { managedUnterveranstaltungWhere } from '../../util/accessScope.js'
import { dayRange } from '../../util/dayRange.js'

/** Stand der Anmeldung: noch nicht offen, offen oder nach Meldeschluss */
function statusWhere(status: 'geplant' | 'laeuft' | 'beendet'): Prisma.UnterveranstaltungWhereInput {
  const now = new Date()
  switch (status) {
    case 'geplant':
      return { meldebeginn: { gt: now } }
    case 'laeuft':
      return { meldebeginn: { lte: now }, meldeschluss: { gte: now } }
    case 'beendet':
      return { meldeschluss: { lt: now } }
  }
}

export const unterveranstaltungListProcedure = defineProtectedQueryProcedure({
  key: 'list',
  roleIds: [Role.ADMIN, Role.GLIEDERUNG_ADMIN],
  inputSchema: z.strictObject({
    mode: z
      .discriminatedUnion('mode', [
        z.strictObject({
          mode: z.literal('veranstaltung'),
          veranstaltungId: z.string().uuid(),
        }),
        z.strictObject({
          mode: z.literal('gliederung'),
          gliederungId: z.string().uuid(),
        }),
      ])
      .optional(),
    table: defineTableInput({
      filter: {
        gliederungName: z.string(),
        type: z.array(z.nativeEnum(UnterveranstaltungType)),
        status: z.enum(['geplant', 'laeuft', 'beendet']),
        meldeschluss: z.tuple([z.date(), z.date()]),
      },
      orderBy: ['veranstaltung_name', 'gliederung_name', 'type', 'meldeschluss', 'teilnahmegebuehr'],
    }),
  }),
  async handler({
    ctx,
    input: {
      mode,
      table: { filter, pagination, orderBy },
    },
  }) {
    const where: Prisma.UnterveranstaltungWhereInput = {
      AND: [managedUnterveranstaltungWhere(ctx), filter?.status ? statusWhere(filter.status) : {}],
      veranstaltungId: mode?.mode === 'veranstaltung' ? mode.veranstaltungId : undefined,
      gliederungId: mode?.mode === 'gliederung' ? mode.gliederungId : undefined,
      gliederung: {
        name: {
          contains: filter?.gliederungName,
          mode: 'insensitive',
        },
      },
      type: filter?.type && { in: filter.type },
      meldeschluss: filter?.meldeschluss && dayRange(filter.meldeschluss),
    }

    const total = await prisma.unterveranstaltung.count({ where })
    const { pageIndex, pageSize, pages } = calculatePagination(total, pagination)

    const ausschreibungen = await prisma.unterveranstaltung.findMany({
      take: pageSize,
      skip: pageSize * pageIndex,
      orderBy: [...(orderBy ?? []), { veranstaltung: { name: 'asc' } }, { gliederung: { name: 'asc' } }, { id: 'asc' }],
      where,
      select: {
        id: true,
        type: true,
        beschreibung: true,
        gliederung: {
          select: {
            id: true,
            name: true,
          },
        },
        veranstaltung: {
          select: {
            id: true,
            name: true,
            hostname: true,
          },
        },
        meldebeginn: true,
        meldeschluss: true,
        maxTeilnehmende: true,
        teilnahmegebuehr: true,
      },
    })

    const groups = await prisma.anmeldung.groupBy({
      by: ['unterveranstaltungId', 'status'],
      where: { unterveranstaltungId: { in: ausschreibungen.map(({ id }) => id) } },
      _count: true,
    })
    const countOf = (id: string, status: AnmeldungStatus) =>
      groups.find((group) => group.unterveranstaltungId === id && group.status === status)?._count ?? 0

    const data = ausschreibungen.map((ausschreibung) => ({
      ...ausschreibung,
      bestaetigt: countOf(ausschreibung.id, 'BESTAETIGT'),
      offen: countOf(ausschreibung.id, 'OFFEN'),
    }))

    return defineQueryResponse({ data, total, pagination: { pageIndex, pageSize, pages } })
  },
})
