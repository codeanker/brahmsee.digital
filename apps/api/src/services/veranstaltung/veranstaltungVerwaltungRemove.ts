import { Role } from '@prisma/client'
import { TRPCError } from '@trpc/server'
import z from 'zod'

import prisma from '../../prisma.js'
import { defineProtectedMutateProcedure } from '../../types/defineProcedure.js'
import logActivity from '../../util/activity.js'

/** Löscht eine Veranstaltung samt Ausschreibungen, solange niemand bestätigt und nichts gebucht ist */
export const veranstaltungVerwaltungRemoveProcedure = defineProtectedMutateProcedure({
  key: 'verwaltungRemove',
  roleIds: [Role.ADMIN],
  inputSchema: z.strictObject({
    id: z.string().uuid(),
  }),
  async handler({ ctx, input: { id } }) {
    const { name } = await prisma.$transaction(
      async (tx) => {
        const bestaetigt = await tx.anmeldung.count({
          where: { unterveranstaltung: { veranstaltungId: id }, status: 'BESTAETIGT' },
        })
        if (bestaetigt > 0) {
          throw new TRPCError({ code: 'BAD_REQUEST', message: 'Es gibt schon bestätigte Anmeldungen.' })
        }
        const [festgeschrieben, buchungen] = await Promise.all([
          tx.abrechnungslauf.count({ where: { veranstaltungId: id, stand: 'FESTGESCHRIEBEN' } }),
          tx.finanzbuchung.count({ where: { veranstaltungId: id } }),
        ])
        if (festgeschrieben + buchungen > 0) {
          throw new TRPCError({ code: 'BAD_REQUEST', message: 'In den Finanzen gibt es schon Buchungen oder Abrechnungsläufe.' })
        }
        await tx.abrechnungslauf.deleteMany({ where: { veranstaltungId: id } })
        // Diese Datensätze löscht die Datenbank nicht von selbst mit
        await tx.faq.deleteMany({ where: { category: { unterveranstaltung: { veranstaltungId: id } } } })
        await tx.faqCategory.deleteMany({ where: { unterveranstaltung: { veranstaltungId: id } } })
        await tx.programmPunkt.deleteMany({ where: { veranstaltungId: id } })
        return tx.veranstaltung.delete({ where: { id }, select: { name: true } })
      },
      // Damit zwischen Prüfung und Löschen niemand bestätigt wird
      { isolationLevel: 'Serializable' }
    )
    await logActivity({
      type: 'DELETE',
      description: `Veranstaltung „${name}“ gelöscht`,
      subjectType: 'veranstaltung',
      subjectId: id,
      causerId: ctx.accountId,
    })
  },
})
