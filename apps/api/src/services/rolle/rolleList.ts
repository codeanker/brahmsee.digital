import { Role } from '@prisma/client'
import z from 'zod'

import prisma from '../../prisma.js'
import { defineProtectedQueryProcedure } from '../../types/defineProcedure.js'
import { darfVergeben } from './darfVergeben.js'
import { rechteFuer } from './rolle.schema.js'
import { ladeVergaben } from './vergaben.js'

const select = { id: true, name: true, beschreibung: true, geltung: true, rechte: true } as const
const orderBy = [{ position: 'asc' as const }, { name: 'asc' as const }]

/** Alle Rollen mit der Zahl der Personen, die sie haben */
export const rolleListProcedure = defineProtectedQueryProcedure({
  key: 'list',
  roleIds: [Role.ADMIN],
  inputSchema: z.void(),
  async handler() {
    const [rollen, vergaben] = await Promise.all([prisma.rolle.findMany({ orderBy, select }), ladeVergaben({})])
    const personen = (rolleId: string | null) =>
      new Set(vergaben.filter(({ rolle }) => rolle.id === rolleId).map(({ account }) => account.id)).size

    return {
      systemAdmins: personen(null),
      rollen: rollen.map((rolle) => ({ ...rolle, rechte: rechteFuer(rolle), personen: personen(rolle.id) })),
    }
  },
})

/** Rollen, die der Account in der Veranstaltung oder Gliederung vergeben darf. Ohne Ziel: alle, nur für System Admins. */
export const rolleVergebbarProcedure = defineProtectedQueryProcedure({
  key: 'vergebbar',
  recht: 'einstellungen.bearbeiten',
  inputSchema: z.strictObject({
    veranstaltungId: z.string().uuid().optional(),
    gliederungId: z.string().uuid().optional(),
  }),
  async handler({ ctx, input: { veranstaltungId, gliederungId } }) {
    const rollen = await prisma.rolle.findMany({ orderBy, select })
    return rollen
      .filter((rolle) => {
        if (gliederungId !== undefined) return darfVergeben(ctx, rolle, { gliederungId })
        if (veranstaltungId !== undefined) return darfVergeben(ctx, rolle, { veranstaltungId })
        return ctx.account.role === Role.ADMIN
      })
      .map((rolle) => ({ ...rolle, rechte: rechteFuer(rolle) }))
  },
})
