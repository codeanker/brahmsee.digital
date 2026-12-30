import { Role } from '@prisma/client'
import z from 'zod'

import prisma from '../../prisma.js'
import { defineProtectedQueryProcedure } from '../../types/defineProcedure.js'
import { managedUnterveranstaltungWhere } from '../../util/accessScope.js'

/**
 * Alle Ausschreibungen einer Veranstaltung, die der Account verwaltet, für Auswahllisten und Zahlen im Seitenkopf.
 */
export const veranstaltungAusschreibungenProcedure = defineProtectedQueryProcedure({
  key: 'ausschreibungen',
  roleIds: [Role.ADMIN, Role.GLIEDERUNG_ADMIN],
  inputSchema: z.strictObject({
    veranstaltungId: z.string().uuid(),
  }),
  async handler({ ctx, input }) {
    const ausschreibungen = await prisma.unterveranstaltung.findMany({
      where: { AND: [{ veranstaltungId: input.veranstaltungId }, managedUnterveranstaltungWhere(ctx)] },
      orderBy: [{ gliederung: { name: 'asc' } }, { id: 'asc' }],
      select: {
        id: true,
        beschreibung: true,
        type: true,
        maxTeilnehmende: true,
        meldeschluss: true,
        gliederung: { select: { name: true } },
        _count: { select: { Anmeldung: { where: { status: 'BESTAETIGT' } } } },
      },
    })
    return ausschreibungen.map(({ _count, ...ausschreibung }) => ({ ...ausschreibung, bestaetigt: _count.Anmeldung }))
  },
})
