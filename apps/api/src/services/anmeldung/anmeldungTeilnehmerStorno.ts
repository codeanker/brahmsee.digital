import { Role } from '@prisma/client'
import z from 'zod'

import { defineProtectedMutateProcedure } from '../../types/defineProcedure.js'
import { requireEigeneLaufende } from './eigeneAnmeldung.js'
import { stornieren } from './stornieren.js'

export const anmeldungTeilnehmerStornoProcedure = defineProtectedMutateProcedure({
  key: 'teilnehmerStorno',
  roleIds: [Role.ADMIN, Role.GLIEDERUNG_ADMIN, Role.USER],
  inputSchema: z.strictObject({
    anmeldungId: z.string().uuid(),
  }),
  async handler({ ctx, input }) {
    await requireEigeneLaufende(ctx, input.anmeldungId)
    await stornieren(input.anmeldungId, ctx.accountId)
  },
})
