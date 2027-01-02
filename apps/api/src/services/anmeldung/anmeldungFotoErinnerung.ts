import { AnmeldungStatus } from '@prisma/client'
import z from 'zod'

import { dayjs } from '@codeanker/helpers'
import prisma from '../../prisma.js'
import { defineProtectedMutateProcedure } from '../../types/defineProcedure.js'
import { managedAnmeldungWhere } from '../../util/accessScope.js'
import logActivity from '../../util/activity.js'
import { sendeZurAnmeldung } from '../email/automatisch.js'
import { fotoErinnerungText } from './fotoErinnerungText.js'
import { getScope, scopeSchema } from './scope.js'

/**
 * Erinnert per E-Mail an fehlende Fotos, für eine Anmeldung oder einen ganzen Ausschnitt. Wer in den letzten 24
 * Stunden schon erinnert wurde, bekommt keine weitere E-Mail.
 */
export const anmeldungFotoErinnerungProcedure = defineProtectedMutateProcedure({
  key: 'fotoErinnerung',
  recht: 'anmeldungen.bearbeiten',
  inputSchema: z
    .strictObject({
      scope: scopeSchema.optional(),
      anmeldungId: z.string().uuid().optional(),
    })
    .refine(({ scope, anmeldungId }) => (scope === undefined) !== (anmeldungId === undefined), {
      message: 'Entweder scope oder anmeldungId muss angegeben sein',
    }),
  async handler({ ctx, input }) {
    const anmeldungen = await prisma.anmeldung.findMany({
      where: {
        AND: [
          managedAnmeldungWhere(ctx, 'anmeldungen.bearbeiten'),
          input.scope ? getScope(ctx, input.scope) : { id: input.anmeldungId },
          { status: { in: [AnmeldungStatus.OFFEN, AnmeldungStatus.BESTAETIGT] }, person: { photoId: null } },
          { unterveranstaltung: { veranstaltung: { fotoAbfragen: true } } },
        ],
      },
      select: { id: true },
    })
    const erinnert = await prisma.activity.findMany({
      where: {
        subjectType: 'anmeldung',
        subjectId: { in: anmeldungen.map(({ id }) => id) },
        type: 'EMAIL',
        description: fotoErinnerungText,
        createdAt: { gte: dayjs().subtract(24, 'hours').toDate() },
      },
      select: { subjectId: true },
    })
    const zuletztErinnert = new Set(erinnert.map(({ subjectId }) => subjectId))

    let verschickt = 0
    for (const { id } of anmeldungen) {
      if (zuletztErinnert.has(id)) continue
      if (!(await sendeZurAnmeldung('FOTO_FEHLT', id, { trotzdem: true }))) continue

      verschickt++
      await logActivity({
        type: 'EMAIL',
        description: fotoErinnerungText,
        subjectType: 'anmeldung',
        subjectId: id,
        causerId: ctx.accountId,
      })
    }

    return { verschickt, ausgelassen: anmeldungen.length - verschickt }
  },
})
