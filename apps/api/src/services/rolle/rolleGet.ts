import { Role } from '@prisma/client'
import z from 'zod'

import prisma from '../../prisma.js'
import { ROLLE_GLIEDERUNG_ADMIN } from '../../rechte.js'
import { defineProtectedQueryProcedure } from '../../types/defineProcedure.js'
import { rechteFuer } from './rolle.schema.js'
import { ladeVergaben } from './vergaben.js'

export const rolleGetProcedure = defineProtectedQueryProcedure({
  key: 'get',
  roleIds: [Role.ADMIN],
  inputSchema: z.strictObject({ id: z.string().uuid() }),
  async handler({ input: { id } }) {
    const [rolle, vergaben] = await Promise.all([
      prisma.rolle.findUniqueOrThrow({
        where: { id },
        select: {
          id: true,
          name: true,
          beschreibung: true,
          geltung: true,
          rechte: true,
          geaendertAm: true,
          geaendertVon: { select: { person: { select: { firstname: true, lastname: true } } } },
        },
      }),
      ladeVergaben({ rolleId: id }),
    ])

    return {
      ...rolle,
      rechte: rechteFuer(rolle),
      geaendertVon: rolle.geaendertVon?.person ?? null,
      /** Neue Anfragen bekommen diese Rolle, deshalb bleibt sie bestehen */
      fest: rolle.id === ROLLE_GLIEDERUNG_ADMIN,
      personen: new Set(vergaben.map(({ account }) => account.id)).size,
      vergaben: vergaben
        .sort((a, b) => a.account.person.lastname.localeCompare(b.account.person.lastname, 'de'))
        .slice(0, 8)
        .map(({ id, account, giltFuer }) => ({ id, accountId: account.id, person: account.person, giltFuer: giltFuer.name })),
    }
  },
})
