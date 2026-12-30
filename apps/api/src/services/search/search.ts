import { Role, type Prisma } from '@prisma/client'
import z from 'zod'

import { logger } from '../../logger.js'
import { meilisearchClient, personIndex } from '../../meilisearch/index.js'
import prisma from '../../prisma.js'
import { defineProtectedQueryProcedure } from '../../types/defineProcedure.js'
import { accessiblePersonWhere, managedAnmeldungWhere, type Actor } from '../../util/accessScope.js'
import { getGliederungRequireAdmin } from '../../util/getGliederungRequireAdmin.js'
import { personSearchWhere } from '../../util/personSearch.js'

const personSelect = {
  id: true,
  firstname: true,
  lastname: true,
  birthday: true,
  gliederung: { select: { name: true } },
} satisfies Prisma.PersonSelect

type Person = Prisma.PersonGetPayload<{ select: typeof personSelect }>

/** Der Index findet auch bei Tippfehlern. Was jemand sehen darf und wie es heißt, entscheidet die Datenbank. */
async function ausDemIndex(actor: Actor, term: string): Promise<Person[]> {
  const filter =
    actor.account.role === Role.ADMIN
      ? undefined
      : [`gliederung.id=${(await getGliederungRequireAdmin(actor.accountId)).id}`]
  const { hits } = await meilisearchClient
    .index<{ id: string }>(personIndex)
    .search(term, { filter, limit: 5, matchingStrategy: 'all', attributesToRetrieve: ['id'] })
  const personen = await prisma.person.findMany({
    where: { AND: [{ id: { in: hits.map(({ id }) => id) } }, accessiblePersonWhere(actor)] },
    select: personSelect,
  })
  // Die Reihenfolge aus dem Index beibehalten
  return hits.flatMap(({ id }) => personen.find((person) => person.id === id) ?? [])
}

async function findePersonen(actor: Actor, term: string): Promise<Person[]> {
  const treffer = await ausDemIndex(actor, term).catch((error: unknown) => {
    logger.error('Der Suchindex antwortet nicht, gesucht wird in der Datenbank.', { error: String(error) })
    return []
  })
  if (treffer.length > 0) return treffer

  // Der Index kann hinterherhängen
  return prisma.person.findMany({
    where: { AND: [accessiblePersonWhere(actor), personSearchWhere(term, { email: true })] },
    orderBy: [{ lastname: 'asc' }, { firstname: 'asc' }],
    take: 5,
    select: personSelect,
  })
}

export const searchProcedure = defineProtectedQueryProcedure({
  key: 'search',
  roleIds: [Role.ADMIN, Role.GLIEDERUNG_ADMIN],
  inputSchema: z.strictObject({
    term: z.string(),
  }),
  async handler({ ctx, input }) {
    // Jedes Wort muss im Namen vorkommen, die Reihenfolge ist egal
    const woerter = input.term.split(/\s+/).filter((wort) => wort !== '')
    if (woerter.length === 0) return { personen: [], anmeldungen: [], veranstaltungen: [] }
    const enthaelt = (wort: string) => ({ contains: wort, mode: 'insensitive' }) as const

    const [personen, anmeldungen, veranstaltungen] = await Promise.all([
      findePersonen(ctx, input.term),
      prisma.anmeldung.findMany({
        where: {
          AND: [
            managedAnmeldungWhere(ctx),
            ...woerter.map((wort) => ({
              person: { OR: [{ firstname: enthaelt(wort) }, { lastname: enthaelt(wort) }] },
            })),
          ],
        },
        orderBy: { createdAt: 'desc' },
        take: 5,
        select: {
          id: true,
          status: true,
          createdAt: true,
          person: { select: { firstname: true, lastname: true } },
          unterveranstaltung: { select: { id: true, veranstaltung: { select: { id: true, name: true } } } },
        },
      }),
      ctx.account.role === Role.ADMIN
        ? prisma.veranstaltung.findMany({
            where: { AND: woerter.map((wort) => ({ name: enthaelt(wort) })) },
            orderBy: { beginn: 'desc' },
            take: 5,
            select: { id: true, name: true, beginn: true },
          })
        : [],
    ])

    return { personen, anmeldungen, veranstaltungen }
  },
})
