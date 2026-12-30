import { AnmeldungStatus, GliederungAccountRole, Role } from '@prisma/client'
import z from 'zod'

import prisma from '../../prisma.js'
import { defineProtectedQueryProcedure } from '../../types/defineProcedure.js'
import { requireManagedUnterveranstaltung } from '../../util/accessScope.js'

/**
 * Zahlen und Verantwortliche einer Ausschreibung für den Kopf und die Übersicht.
 */
export const unterveranstaltungSummaryProcedure = defineProtectedQueryProcedure({
  key: 'summary',
  roleIds: [Role.ADMIN, Role.GLIEDERUNG_ADMIN],
  inputSchema: z.strictObject({
    id: z.string().uuid(),
  }),
  async handler({ ctx, input }) {
    const { id, veranstaltungId, gliederungId } = await requireManagedUnterveranstaltung(ctx, input.id)

    const [statusGroups, dokumente, felder, anmeldelinks, verantwortliche] = await Promise.all([
      prisma.anmeldung.groupBy({ by: ['status'], where: { unterveranstaltungId: id }, _count: true }),
      prisma.unterveranstaltungDocument.count({ where: { unterveranstaltungId: id } }),
      prisma.customField.count({ where: { OR: [{ unterveranstaltungId: id }, { veranstaltungId }] } }),
      prisma.anmeldungLink.count({ where: { unterveranstaltungId: id } }),
      prisma.gliederungToAccount.findMany({
        where: {
          gliederungId,
          role: GliederungAccountRole.DELEGATIONSLEITER,
          confirmedByGliederung: true,
          account: { status: 'AKTIV' },
        },
        orderBy: { account: { person: { lastname: 'asc' } } },
        select: {
          account: { select: { id: true, email: true, person: { select: { firstname: true, lastname: true } } } },
        },
      }),
    ])

    const countOf = (status: AnmeldungStatus) => statusGroups.find((group) => group.status === status)?._count ?? 0

    return {
      anmeldungen: {
        total: statusGroups.reduce((sum, group) => sum + group._count, 0),
        OFFEN: countOf('OFFEN'),
        BESTAETIGT: countOf('BESTAETIGT'),
        STORNIERT: countOf('STORNIERT'),
        ABGELEHNT: countOf('ABGELEHNT'),
      },
      dokumente,
      felder,
      anmeldelinks,
      verantwortliche: verantwortliche.map(({ account: { id, email, person } }) => ({
        id,
        email,
        name: `${person.firstname} ${person.lastname}`,
      })),
    }
  },
})
