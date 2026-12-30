import { Role } from '@prisma/client'
import z from 'zod'

import prisma from '../../prisma.js'
import { defineProtectedQueryProcedure } from '../../types/defineProcedure.js'

export const gliederungVerwaltungGetProcedure = defineProtectedQueryProcedure({
  key: 'verwaltungGet',
  roleIds: [Role.ADMIN],
  inputSchema: z.strictObject({
    id: z.string().uuid(),
  }),
  async handler(options) {
    const { unterveranstaltungen, GliederungToAccount, ...gliederung } = await prisma.gliederung.findUniqueOrThrow({
      where: {
        id: options.input.id,
      },
      select: {
        id: true,
        name: true,
        edv: true,
        domain: true,
        unterveranstaltungen: {
          orderBy: { veranstaltung: { beginn: 'desc' } },
          select: {
            id: true,
            type: true,
            maxTeilnehmende: true,
            meldeschluss: true,
            veranstaltung: { select: { name: true } },
            _count: { select: { Anmeldung: { where: { status: 'BESTAETIGT' } } } },
          },
        },
        GliederungToAccount: {
          orderBy: { createdAt: 'asc' },
          select: {
            id: true,
            createdAt: true,
            confirmedByGliederung: true,
            account: {
              select: {
                id: true,
                email: true,
                person: { select: { firstname: true, lastname: true, photoId: true } },
              },
            },
          },
        },
      },
    })
    return {
      ...gliederung,
      ausschreibungen: unterveranstaltungen.map(({ _count, ...rest }) => ({ ...rest, bestaetigt: _count.Anmeldung })),
      verantwortliche: GliederungToAccount,
    }
  },
})
