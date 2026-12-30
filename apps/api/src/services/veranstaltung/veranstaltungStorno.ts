import z from 'zod'

import prisma from '../../prisma.js'
import { defineProtectedMutateProcedure } from '../../types/defineProcedure.js'
import logActivity from '../../util/activity.js'
import { stornoSchema } from './veranstaltung.schema.js'
import { requireVeranstaltung } from '../../util/zugriff.js'

/** Staffel und Ausnahmen für Abmeldungen */
export const veranstaltungStornoPatchProcedure = defineProtectedMutateProcedure({
  key: 'stornoPatch',
  recht: 'einstellungen.bearbeiten',
  inputSchema: z.strictObject({
    id: z.string().uuid(),
    data: stornoSchema,
  }),
  async handler({ ctx, input: { id, data } }) {
    requireVeranstaltung(ctx, 'einstellungen.bearbeiten', id)

    await prisma.veranstaltung.update({
      where: { id },
      data: { ...data, stornoStufen: { deleteMany: {}, create: data.stornoStufen } },
      select: { id: true },
    })
    await logActivity({
      type: 'UPDATE',
      description: 'Storno-Regeln geändert',
      subjectType: 'veranstaltung',
      subjectId: id,
      causerId: ctx.accountId,
    })
  },
})
