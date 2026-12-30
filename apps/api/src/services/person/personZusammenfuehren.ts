import { AnmeldungStatus, Role } from '@prisma/client'
import { TRPCError } from '@trpc/server'
import z from 'zod'

import { deleteMeiliPerson } from '../../meilisearch/person.js'
import prisma from '../../prisma.js'
import { defineProtectedMutateProcedure } from '../../types/defineProcedure.js'
import logActivity from '../../util/activity.js'

const select = {
  id: true,
  firstname: true,
  lastname: true,
  photoId: true,
  verwaltetVonId: true,
  account: { select: { id: true } },
  _count: { select: { notfallkontakte: true } },
  anmeldungen: {
    where: { status: { in: [AnmeldungStatus.OFFEN, AnmeldungStatus.BESTAETIGT] } },
    select: { unterveranstaltung: { select: { veranstaltungId: true } } },
  },
}

/**
 * Führt eine doppelt angelegte Person mit einer anderen zusammen. Anmeldungen gehen über, Foto, Notfallkontakte und
 * Konto nur, wenn sie bei der verbleibenden Person fehlen. Alle anderen Angaben der verbleibenden Person gelten weiter.
 */
export const personZusammenfuehrenProcedure = defineProtectedMutateProcedure({
  key: 'zusammenfuehren',
  roleIds: [Role.ADMIN],
  inputSchema: z
    .strictObject({ bleibtId: z.string().uuid(), doppeltId: z.string().uuid() })
    .refine(({ bleibtId, doppeltId }) => bleibtId !== doppeltId, {
      message: 'Eine Person lässt sich nicht mit sich selbst zusammenführen.',
    }),
  async handler({ ctx, input: { bleibtId, doppeltId } }) {
    await prisma.$transaction(async (tx) => {
      const [bleibt, doppelt] = await Promise.all([
        tx.person.findUnique({ where: { id: bleibtId }, select }),
        tx.person.findUnique({ where: { id: doppeltId }, select }),
      ])
      if (bleibt === null || doppelt === null) {
        throw new TRPCError({ code: 'NOT_FOUND' })
      }
      if (bleibt.account && doppelt.account) {
        throw new TRPCError({ code: 'BAD_REQUEST', message: 'Beide Personen haben ein eigenes Konto. Lösche zuerst eines davon.' })
      }
      const veranstaltungen = new Set(bleibt.anmeldungen.map((a) => a.unterveranstaltung.veranstaltungId))
      if (doppelt.anmeldungen.some((a) => veranstaltungen.has(a.unterveranstaltung.veranstaltungId))) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'Beide Personen sind für dieselbe Veranstaltung angemeldet. Storniere zuerst eine der Anmeldungen.',
        })
      }

      await tx.anmeldung.updateMany({ where: { personId: doppeltId }, data: { personId: bleibtId } })
      // Auslagen und Reisekosten, die noch erstattet werden
      await tx.finanzbuchung.updateMany({ where: { personId: doppeltId }, data: { personId: bleibtId } })
      if (bleibt._count.notfallkontakte === 0) {
        await tx.notfallkontakt.updateMany({ where: { personId: doppeltId }, data: { personId: bleibtId } })
      }
      if (doppelt.account) {
        await tx.account.update({ where: { id: doppelt.account.id }, data: { personId: bleibtId } })
      }
      if (bleibt.photoId === null && doppelt.photoId !== null) {
        await tx.person.update({ where: { id: doppeltId }, data: { photoId: null } })
        await tx.person.update({ where: { id: bleibtId }, data: { photoId: doppelt.photoId } })
      }
      if (bleibt.verwaltetVonId === null && doppelt.verwaltetVonId !== null) {
        await tx.person.update({ where: { id: bleibtId }, data: { verwaltetVonId: doppelt.verwaltetVonId } })
      }
      await tx.person.delete({ where: { id: doppeltId } })
    })

    await deleteMeiliPerson(doppeltId)
    await logActivity({
      type: 'UPDATE',
      description: 'Mit einer doppelt angelegten Person zusammengeführt',
      subjectType: 'person',
      subjectId: bleibtId,
      causerId: ctx.accountId,
    })
  },
})
