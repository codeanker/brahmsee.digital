import { Role } from '@prisma/client'
import z from 'zod'

import prisma from '../../prisma.js'
import { defineProtectedMutateProcedure } from '../../types/defineProcedure.js'
import { requireBestaetigt } from './requireBestaetigt.js'

/** Merkt sich, wann eine Person ankommt, die sich verspätet */
export const anwesenheitErwartetProcedure = defineProtectedMutateProcedure({
  key: 'erwartet',
  roleIds: [Role.ADMIN, Role.GLIEDERUNG_ADMIN],
  inputSchema: z.strictObject({
    anmeldungId: z.string().uuid(),
    kommtGegen: z
      .string()
      .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Bitte eine Uhrzeit wie 18:00 angeben.')
      .nullable(),
  }),
  async handler({ ctx, input: { anmeldungId, kommtGegen } }) {
    await requireBestaetigt(ctx, [anmeldungId])
    await prisma.anwesenheit.upsert({
      where: { anmeldungId },
      create: { anmeldungId, kommtGegen },
      update: { kommtGegen },
    })
  },
})
