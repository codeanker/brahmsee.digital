import { Role } from '@prisma/client'
import z from 'zod'

import prisma from '../../prisma.js'
import { defineProtectedQueryProcedure } from '../../types/defineProcedure.js'
import { managedUnterveranstaltungWhere } from '../../util/accessScope.js'
import { visibleVeranstaltungWhere } from './veranstaltung.schema.js'
import { unterveranstaltungSelect, veranstaltungSelect } from './veranstaltung.list.js'

export const veranstaltungVerwaltungGetProcedure = defineProtectedQueryProcedure({
  key: 'verwaltungGet',
  roleIds: [Role.ADMIN, Role.GLIEDERUNG_ADMIN],
  inputSchema: z.strictObject({
    id: z.string().uuid(),
  }),
  async handler({ ctx, input }) {
    const v = await prisma.veranstaltung.findFirstOrThrow({
      where: { AND: [{ id: input.id }, visibleVeranstaltungWhere(ctx)] },
      select: {
        ...veranstaltungSelect,
        publicReadToken: true,
        stornoBezug: true,
        stornoEinheit: true,
        stornoStufen: { select: { tage: true, wert: true }, orderBy: { tage: 'desc' } },
        stornoNachBeginn: true,
        stornoErsatzpersonFrei: true,
        stornoTshirtVoll: true,
        stornoBegruendung: true,
        mahlzeiten: { distinct: ['type'], select: { type: true } },
        unterveranstaltungen: {
          where: managedUnterveranstaltungWhere(ctx),
          select: {
            ...unterveranstaltungSelect,
          },
        },
      },
    })

    const mapped = {
      ...v,
      anzahlAnmeldungen: v.unterveranstaltungen.reduce((a, b) => a + b._count.Anmeldung, 0),
    }

    return mapped
  },
})
