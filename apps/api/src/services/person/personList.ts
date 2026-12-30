import { Prisma, Role } from '@prisma/client'
import z from 'zod'

import prisma from '../../prisma.js'
import { defineProtectedQueryProcedure } from '../../types/defineProcedure.js'
import { calculatePagination, defineQueryResponse, defineTableInput } from '../../types/defineTableProcedure.js'
import { verdeckeAngaben } from '../../util/angaben.js'
import { sichtbareAngabenJePerson } from './sichtbareAngabenJePerson.js'
import { accessibleAnmeldungWhere, accessiblePersonWhere } from '../../util/accessScope.js'
import { ageRangeSchema, ageRangeToBirthday, personSearchWhere } from '../../util/personSearch.js'

export const personListProcedure = defineProtectedQueryProcedure({
  key: 'list',
  roleIds: [Role.ADMIN, Role.GLIEDERUNG_ADMIN, Role.USER],
  inputSchema: defineTableInput({
    filter: {
      name: z.string(),
      gliederung: z.array(z.string().uuid()),
      alter: ageRangeSchema,
      foto: z.enum(['vorhanden', 'fehlt']),
      account: z.enum(['vorhanden', 'fehlt']),
    },
    orderBy: ['lastname', 'birthday', 'gliederung_name', 'email', 'anmeldungen__count'],
  }),
  handler: async ({ ctx, input: { filter, orderBy, pagination } }) => {
    const where: Prisma.PersonWhereInput = {
      gliederungId: filter?.gliederung && { in: filter.gliederung },
      birthday: filter?.alter && ageRangeToBirthday(filter.alter),
      photoId: filter?.foto && (filter.foto === 'fehlt' ? null : { not: null }),
      account: filter?.account && (filter.account === 'vorhanden' ? { isNot: null } : { is: null }),
      AND: [accessiblePersonWhere(ctx, 'ansehen'), filter?.name ? personSearchWhere(filter.name, { email: true }) : {}],
    }

    const total = await prisma.person.count({ where })
    const { pageIndex, pageSize, pages } = calculatePagination(total, pagination)

    const persons = await prisma.person.findMany({
      take: pageSize,
      skip: pageSize * pageIndex,
      where,
      orderBy: [...(orderBy ?? []), { id: 'asc' }],
      select: {
        id: true,
        firstname: true,
        lastname: true,
        email: true,
        telefon: true,
        birthday: true,
        photoId: true,
        gliederung: {
          select: {
            name: true,
          },
        },
        account: {
          select: {
            id: true,
          },
        },
        _count: {
          select: {
            anmeldungen: { where: accessibleAnmeldungWhere(ctx, 'ansehen') },
          },
        },
        anmeldungen: {
          where: accessibleAnmeldungWhere(ctx, 'ansehen'),
          select: {
            unterveranstaltung: {
              select: {
                veranstaltung: {
                  select: {
                    name: true,
                  },
                },
              },
            },
          },
        },
      },
    })

    const sichtbar = await sichtbareAngabenJePerson(
      ctx,
      persons.map(({ id }) => id)
    )
    const data = persons.map((person) => verdeckeAngaben(person, sichtbar(person.id)))

    return defineQueryResponse({ data, total, pagination: { pageIndex, pageSize, pages } })
  },
})

/**
 * Gliederungen der Personen, die der Account sieht, für den Filter der Liste.
 */
export const personFilterOptionsProcedure = defineProtectedQueryProcedure({
  key: 'filterOptions',
  roleIds: [Role.ADMIN, Role.GLIEDERUNG_ADMIN, Role.USER],
  inputSchema: z.void(),
  async handler({ ctx }) {
    const personen = accessiblePersonWhere(ctx, 'ansehen')
    const gliederungen = await prisma.gliederung.findMany({
      where: { personen: { some: personen } },
      orderBy: { name: 'asc' },
      select: { id: true, name: true, _count: { select: { personen: { where: personen } } } },
    })
    return { gliederungen: gliederungen.map(({ _count, ...g }) => ({ ...g, count: _count.personen })) }
  },
})
