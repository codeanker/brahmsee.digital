import { AnmeldungStatus, Essgewohnheit, Prisma, Role } from '@prisma/client'
import z from 'zod'

import prisma from '../../prisma.js'
import { defineProtectedQueryProcedure } from '../../types/defineProcedure.js'
import { ageRangeSchema, ageRangeToBirthday, personSearchWhere } from '../../util/personSearch.js'
import { sichtbareAngaben, verdeckeAngaben } from '../../util/angaben.js'
import { dayRange } from '../../util/dayRange.js'
import { calculatePagination, defineQueryResponse, defineTableInput } from '../../types/defineTableProcedure.js'
import { getScope, scopeSchema } from './scope.js'

export const anmeldungListProcedure = defineProtectedQueryProcedure({
  key: 'list',
  roleIds: [Role.ADMIN, Role.GLIEDERUNG_ADMIN, Role.USER],
  inputSchema: defineTableInput({
    filter: {
      scope: scopeSchema,
      person: z.string(),
      gliederung: z.array(z.string().uuid()),
      ausschreibung: z.array(z.string().uuid()),
      status: z.array(z.nativeEnum(AnmeldungStatus)),
      foto: z.enum(['vorhanden', 'fehlt']),
      alter: ageRangeSchema,
      createdAt: z.tuple([z.date(), z.date()]),
      essgewohnheit: z.array(z.nativeEnum(Essgewohnheit)),
    },
    orderBy: ['person_lastname', 'person_birthday', 'person_gliederung_name', 'createdAt', 'status'],
  }),
  async handler({ ctx, input: { filter, pagination, orderBy } }) {
    const where: Prisma.AnmeldungWhereInput = {
      AND: getScope(ctx, filter?.scope ?? { type: 'own' }),
      unterveranstaltungId: filter?.ausschreibung && { in: filter.ausschreibung },
      status: filter?.status && { in: filter.status },
      createdAt: filter?.createdAt && dayRange(filter.createdAt),
      person: {
        AND: filter?.person ? personSearchWhere(filter.person) : undefined,
        photoId: filter?.foto && (filter.foto === 'fehlt' ? null : { not: null }),
        gliederungId: filter?.gliederung && { in: filter.gliederung },
        birthday: filter?.alter && ageRangeToBirthday(filter.alter),
        essgewohnheit: filter?.essgewohnheit && { in: filter.essgewohnheit },
      },
    }

    const total = await prisma.anmeldung.count({ where })
    const { pageIndex, pageSize, pages } = calculatePagination(total, pagination)

    const anmeldungen = await prisma.anmeldung.findMany({
      take: pageSize,
      skip: pageSize * pageIndex,
      // Die ID am Ende hält die Reihenfolge beim Blättern stabil
      orderBy: [...(orderBy?.length ? orderBy : [{ createdAt: 'desc' as const }]), { id: 'asc' }],
      where,
      select: {
        id: true,
        createdAt: true,
        accountId: true,
        person: {
          select: {
            id: true,
            firstname: true,
            lastname: true,
            photoId: true,
            birthday: true,
            email: true,
            telefon: true,
            essgewohnheit: true,
            gliederung: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        },
        status: true,
        unterveranstaltung: {
          select: {
            id: true,
            beschreibung: true,
            gliederung: { select: { id: true, name: true } },
            veranstaltung: {
              select: {
                id: true,
                meldeschluss: true,
              },
            },
          },
        },
      },
    })

    const data = anmeldungen.map(({ accountId, person, ...anmeldung }) => {
      const { veranstaltung, gliederung } = anmeldung.unterveranstaltung
      const sichtbar = sichtbareAngaben(ctx, {
        accountId,
        veranstaltungId: veranstaltung.id,
        gliederungId: gliederung.id,
      })
      return { ...anmeldung, person: verdeckeAngaben(person, sichtbar) }
    })

    return defineQueryResponse({ data, total, pagination: { pageIndex, pageSize, pages } })
  },
})

export const anmeldungCountProcedure = defineProtectedQueryProcedure({
  key: 'count',
  roleIds: [Role.ADMIN, Role.GLIEDERUNG_ADMIN, Role.USER],
  inputSchema: z.strictObject({
    filter: scopeSchema,
  }),
  async handler({ ctx, input }) {
    const countEntries = await Promise.all(
      Object.values(AnmeldungStatus).map(async (status) => {
        return [
          status,
          await prisma.anmeldung.count({
            where: {
              ...getScope(ctx, input.filter),
              status: status,
            },
          }),
        ]
      })
    )

    const total = countEntries.reduce((acc, [, count]) => acc + Number(count), 0)
    return { total, ...Object.fromEntries(countEntries) } as Record<AnmeldungStatus, number> & { total: number }
  },
})

/**
 * Gliederungen und Ausschreibungen, nach denen sich der Ausschnitt filtern lässt, mit Anzahl der Anmeldungen.
 */
export const anmeldungFilterOptionsProcedure = defineProtectedQueryProcedure({
  key: 'filterOptions',
  roleIds: [Role.ADMIN, Role.GLIEDERUNG_ADMIN, Role.USER],
  inputSchema: z.strictObject({
    filter: scopeSchema,
  }),
  async handler({ ctx, input }) {
    const anmeldungen = await prisma.anmeldung.findMany({
      where: getScope(ctx, input.filter),
      select: {
        person: { select: { gliederung: { select: { id: true, name: true } } } },
        unterveranstaltung: {
          select: { id: true, beschreibung: true, gliederung: { select: { name: true } } },
        },
      },
    })

    return {
      gliederungen: countOptions(anmeldungen.map(({ person }) => person.gliederung)),
      ausschreibungen: countOptions(
        anmeldungen.map(({ unterveranstaltung: { id, beschreibung, gliederung } }) => ({
          id,
          name: beschreibung ? `${gliederung.name}, ${beschreibung}` : gliederung.name,
        }))
      ),
    }
  },
})

function countOptions(entries: ({ id: string; name: string } | null)[]) {
  const options = new Map<string, { id: string; name: string; count: number }>()
  for (const entry of entries) {
    if (entry === null) continue
    const option = options.get(entry.id) ?? { ...entry, count: 0 }
    option.count++
    options.set(entry.id, option)
  }
  return Array.from(options.values()).sort((a, b) => a.name.localeCompare(b.name, 'de'))
}
