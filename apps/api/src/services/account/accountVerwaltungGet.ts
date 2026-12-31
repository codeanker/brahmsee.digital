import { Role } from '@prisma/client'
import z from 'zod'

import prisma from '../../prisma.js'
import { defineProtectedQueryProcedure } from '../../types/defineProcedure.js'

export const accountVerwaltungGetProcedure = defineProtectedQueryProcedure({
  key: 'verwaltungGet',
  roleIds: [Role.ADMIN],
  inputSchema: z.strictObject({
    id: z.string().uuid(),
  }),
  async handler(options) {
    const res = await prisma.account.findUniqueOrThrow({
      where: {
        id: options.input.id,
      },
      select: {
        id: true,
        email: true,
        activatedAt: true,
        lastLoginAt: true,
        status: true,
        role: true,
        zugang: true,
        dlrgOauthId: true,
        personId: true,
        faktoren: { select: { art: true, createdAt: true }, orderBy: { createdAt: 'asc' } },
        person: {
          select: {
            firstname: true,
            lastname: true,
            birthday: true,
            gender: true,
            photoId: true,
            gliederung: { select: { name: true } },
          },
        },
        GliederungToAccount: {
          orderBy: { createdAt: 'asc' },
          select: {
            id: true,
            createdAt: true,
            confirmedByGliederung: true,
            gliederung: { select: { id: true, name: true } },
          },
        },
      },
    })

    // Die Kennung beim ISC bleibt auf dem Server
    const { dlrgOauthId, GliederungToAccount, ...account } = res
    return { ...account, mitIsc: dlrgOauthId !== null, zugriffe: GliederungToAccount }
  },
})
