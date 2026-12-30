import { Role } from '@prisma/client'
import { TRPCError } from '@trpc/server'
import z from 'zod'

import prisma from '../../prisma.js'
import { defineProtectedQueryProcedure } from '../../types/defineProcedure.js'
import { calculatePagination, defineQueryResponse, defineTableInput } from '../../types/defineTableProcedure.js'
import { accessiblePersonWhere } from '../../util/accessScope.js'
import { personSearchWhere } from '../../util/personSearch.js'
import { geltungsbereich, hatRechtFuer, requireVeranstaltung, type Actor } from '../../util/zugriff.js'
import { darfVergeben } from './darfVergeben.js'
import { ladeVergaben, type Ausschnitt, type Vergabe } from './vergaben.js'

const vergleiche: Record<string, (a: Vergabe, b: Vergabe) => number> = {
  person: () => 0,
  rolle: (a, b) => a.rolle.name.localeCompare(b.rolle.name, 'de'),
  giltFuer: (a, b) => a.giltFuer.name.localeCompare(b.giltFuer.name, 'de'),
  zeitraum: (a, b) => (a.bis?.getTime() ?? Infinity) - (b.bis?.getTime() ?? Infinity) || 0,
  zuletzt: (a, b) => (a.account.lastLoginAt?.getTime() ?? 0) - (b.account.lastLoginAt?.getTime() ?? 0),
  seit: (a, b) => (a.seit?.getTime() ?? 0) - (b.seit?.getTime() ?? 0),
}

function nachPerson(a: Vergabe, b: Vergabe) {
  const name = ({ account: { id, person } }: Vergabe) => `${person.lastname} ${person.firstname} ${id}`
  // Ein System Admin steht vor den übrigen Rollen derselben Person
  const rang = ({ art }: Vergabe) => ['admin', 'rolle', 'gliederung'].indexOf(art)
  return name(a).localeCompare(name(b), 'de') || rang(a) - rang(b)
}

/** Alles sehen nur System Admins. Wer Einstellungen ansehen darf, sieht das Team der Veranstaltung oder Gliederung. */
function requireAusschnitt(actor: Actor, { veranstaltungId, gliederungId }: Ausschnitt) {
  if (actor.account.role === Role.ADMIN) return
  if (gliederungId !== undefined && hatRechtFuer(actor, 'einstellungen.ansehen', { gliederungId })) return
  if (veranstaltungId !== undefined && gliederungId === undefined) {
    requireVeranstaltung(actor, 'einstellungen.ansehen', veranstaltungId)
    return
  }
  throw new TRPCError({ code: 'FORBIDDEN' })
}

export const vergabeListProcedure = defineProtectedQueryProcedure({
  key: 'vergaben',
  recht: 'einstellungen.ansehen',
  inputSchema: z.strictObject({
    ausschnitt: z
      .strictObject({
        veranstaltungId: z.string().uuid(),
        gliederungId: z.string().uuid(),
        accountId: z.string().uuid(),
      })
      .partial(),
    table: defineTableInput({
      filter: {
        person: z.string(),
        /** `null` steht für System Admin */
        rolle: z.array(z.string().uuid().nullable()),
        giltFuer: z.array(z.enum(['plattform', 'veranstaltung', 'gliederung'])),
        befristung: z.enum(['unbefristet', 'befristet', 'abgelaufen']),
      },
      orderBy: ['person', 'rolle', 'giltFuer', 'zeitraum', 'seit', 'zuletzt'],
    }),
  }),
  async handler({ ctx, input: { ausschnitt, table } }) {
    requireAusschnitt(ctx, ausschnitt)
    const { filter, pagination, orderBy } = table
    const [alle, rollen] = await Promise.all([
      ladeVergaben(ausschnitt),
      prisma.rolle.findMany({ select: { id: true, geltung: true, rechte: true } }),
    ])

    const woerter = (filter?.person ?? '').toLowerCase().split(/\s+/).filter(Boolean)
    const tag = Date.now()
    const treffer = alle.filter(({ account, rolle, giltFuer, von, bis, aktiv }) => {
      const text = `${account.person.firstname} ${account.person.lastname} ${account.email}`.toLowerCase()
      const abgelaufen = !aktiv && bis !== null && bis.getTime() < tag
      return (
        woerter.every((wort) => text.includes(wort)) &&
        (filter?.rolle === undefined || filter.rolle.includes(rolle.id)) &&
        (filter?.giltFuer === undefined || filter.giltFuer.includes(giltFuer.art)) &&
        (filter?.befristung === undefined ||
          (filter.befristung === 'abgelaufen'
            ? abgelaufen
            : (filter.befristung === 'befristet') === (von !== null || bis !== null)))
      )
    })

    const [zuerst] = orderBy ?? []
    const [feld, richtung] = Object.entries(zuerst ?? { person: 'asc' })[0]!
    const vorzeichen = richtung === ('desc' as typeof richtung) ? -1 : 1
    treffer.sort((a, b) =>
      feld === 'person' ? vorzeichen * nachPerson(a, b) : vorzeichen * vergleiche[feld]!(a, b) || nachPerson(a, b)
    )

    const { pageIndex, pageSize, pages } = calculatePagination(treffer.length, pagination)
    const data = treffer.slice(pageIndex * pageSize, (pageIndex + 1) * pageSize).map((vergabe) => {
      const rolle = rollen.find(({ id }) => id === vergabe.rolle.id)
      const ziel =
        vergabe.giltFuer.art === 'gliederung'
          ? { gliederungId: vergabe.giltFuer.id }
          : { veranstaltungId: vergabe.giltFuer.id }
      return {
        ...vergabe,
        selbst: vergabe.account.id === ctx.accountId,
        /** Die eigene Rolle ändert jemand anderes, damit sich niemand aussperrt */
        aenderbar: rolle !== undefined && vergabe.account.id !== ctx.accountId && darfVergeben(ctx, rolle, ziel),
      }
    })

    return {
      ...defineQueryResponse({ data, total: treffer.length, pagination: { pageIndex, pageSize, pages } }),
      personen: new Set(alle.map(({ account }) => account.id)).size,
    }
  },
})

/** Accounts für das Feld „Person“. Außer System Admins findet jeder nur Personen, die er ohnehin sehen darf. */
export const vergabePersonenProcedure = defineProtectedQueryProcedure({
  key: 'personen',
  recht: 'einstellungen.bearbeiten',
  inputSchema: z.strictObject({ term: z.string().trim() }),
  async handler({ ctx, input: { term } }) {
    if (term.length < 2) return []
    return prisma.account.findMany({
      where: {
        status: { not: 'DEAKTIVIERT' },
        person: ctx.account.role === Role.ADMIN ? {} : accessiblePersonWhere(ctx, 'ansehen'),
        OR: [{ email: { contains: term, mode: 'insensitive' } }, { person: personSearchWhere(term) }],
      },
      orderBy: [{ person: { lastname: 'asc' } }, { person: { firstname: 'asc' } }, { id: 'asc' }],
      take: 8,
      select: { id: true, email: true, zugang: true, person: { select: { firstname: true, lastname: true } } },
    })
  },
})

/** Veranstaltungen, die sich beim Vergeben auswählen lassen: die kommenden zuerst */
export const vergabeVeranstaltungenProcedure = defineProtectedQueryProcedure({
  key: 'veranstaltungen',
  recht: 'einstellungen.bearbeiten',
  inputSchema: z.void(),
  handler({ ctx }) {
    const { plattform, veranstaltungIds } = geltungsbereich(ctx, 'einstellungen.bearbeiten')
    return prisma.veranstaltung.findMany({
      where: plattform ? {} : { id: { in: veranstaltungIds } },
      orderBy: { beginn: 'desc' },
      select: { id: true, name: true, beginn: true, ende: true },
    })
  },
})
