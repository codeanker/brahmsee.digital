import { AnmeldungStatus } from '@prisma/client'
import z from 'zod'

import { defineProtectedMutateProcedure } from '../../types/defineProcedure.js'
import { requireManagedAnmeldung } from '../../util/accessScope.js'
import { stornieren } from './stornieren.js'

export const anmeldungVerwaltungStornoProcedure = defineProtectedMutateProcedure({
  key: 'verwaltungStorno',
  recht: 'anmeldungen.abmelden',
  inputSchema: z.strictObject({
    anmeldungId: z.string().uuid(),
  }),
  async handler({ ctx, input }) {
    const { id, status } = await requireManagedAnmeldung(ctx, 'anmeldungen.abmelden', input.anmeldungId)
    if (status !== AnmeldungStatus.STORNIERT) await stornieren(id, ctx.accountId)
    return { success: true }
  },
})
