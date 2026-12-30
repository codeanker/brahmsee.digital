import z from 'zod'

import prisma from '../../prisma.js'
import { defineProtectedMutateProcedure } from '../../types/defineProcedure.js'
import { requireManagedAnmeldung } from '../../util/accessScope.js'
import logActivity from '../../util/activity.js'
import { requireVerpflegungOfVeranstaltung } from './verpflegung.js'

/** Mahlzeiten und Übernachtungen einer Anmeldung festlegen */
export const anmeldungVerpflegungPatchProcedure = defineProtectedMutateProcedure({
  key: 'verpflegungPatch',
  recht: 'anmeldungen.bearbeiten',
  inputSchema: z.strictObject({
    anmeldungId: z.string().uuid(),
    mahlzeitenIds: z.array(z.string().uuid()).max(200),
    uebernachtungsTage: z.array(z.date()).max(60),
  }),
  async handler({ ctx, input: { anmeldungId, mahlzeitenIds, uebernachtungsTage } }) {
    const { id, unterveranstaltungId } = await requireManagedAnmeldung(ctx, 'anmeldungen.bearbeiten', anmeldungId)
    const { veranstaltungId, type } = await prisma.unterveranstaltung.findUniqueOrThrow({
      where: { id: unterveranstaltungId },
      select: { veranstaltungId: true, type: true },
    })
    await requireVerpflegungOfVeranstaltung({ veranstaltungId, type }, { mahlzeitenIds, uebernachtungsTage })

    await prisma.anmeldung.update({
      where: { id },
      data: {
        mahlzeiten: { set: mahlzeitenIds.map((mahlzeitId) => ({ id: mahlzeitId })) },
        uebernachtungsTage,
        // An- und Abreise der Crew ergeben sich danach wieder aus den Nächten
        ...(uebernachtungsTage.length > 0 && { anreise: null, abreise: null }),
      },
    })
    await logActivity({
      type: 'UPDATE',
      description: 'Anwesenheit und Verpflegung geändert',
      subjectType: 'anmeldung',
      subjectId: id,
      causerId: ctx.accountId,
    })
  },
})
