import { Role } from '@prisma/client'
import z from 'zod'

import prisma from '../../prisma.js'
import { defineProtectedQueryProcedure } from '../../types/defineProcedure.js'

/** Wie viele Gliederungen es gibt und wie viele davon bei der nächsten Veranstaltung dabei sind */
export const gliederungZahlenProcedure = defineProtectedQueryProcedure({
  key: 'zahlen',
  roleIds: [Role.ADMIN],
  inputSchema: z.void(),
  async handler() {
    const [gesamt, naechste] = await Promise.all([
      prisma.gliederung.count(),
      prisma.veranstaltung.findFirst({
        where: { entwurf: false, ende: { gte: new Date() }, unterveranstaltungen: { some: { type: 'GLIEDERUNG' } } },
        orderBy: { beginn: 'asc' },
        select: { name: true, unterveranstaltungen: { where: { type: 'GLIEDERUNG' }, select: { gliederungId: true } } },
      }),
    ])
    return {
      gesamt,
      naechste: naechste && {
        name: naechste.name,
        dabei: new Set(naechste.unterveranstaltungen.map(({ gliederungId }) => gliederungId)).size,
      },
    }
  },
})
