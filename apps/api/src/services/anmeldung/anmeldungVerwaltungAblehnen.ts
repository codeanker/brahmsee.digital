import { AnmeldungStatus } from '@prisma/client'
import { TRPCError } from '@trpc/server'
import z from 'zod'

import prisma from '../../prisma.js'
import { defineProtectedMutateProcedure } from '../../types/defineProcedure.js'
import { requireManagedAnmeldung } from '../../util/accessScope.js'
import logActivity from '../../util/activity.js'
import { sendeZurAnmeldung } from '../email/automatisch.js'

export const anmeldungVerwaltungAblehnenProcedure = defineProtectedMutateProcedure({
  key: 'verwaltungAblehnen',
  recht: 'anmeldungen.entscheiden',
  inputSchema: z.strictObject({
    anmeldungId: z.string().uuid(),
    /** Steht in der E-Mail an die Familie */
    begruendung: z.string().trim().max(1000).optional(),
  }),
  async handler(options) {
    const { id } = await requireManagedAnmeldung(options.ctx, 'anmeldungen.entscheiden', options.input.anmeldungId)
    const where = { id }
    const { begruendung = '' } = options.input

    const anmeldung = await prisma.anmeldung.findUnique({
      where,
      select: {
        status: true,
        abgemeldetAm: true,
      },
    })

    if (anmeldung?.status === AnmeldungStatus.ABGELEHNT) {
      return "Status ist bereits 'ABGELEHNT'"
    }
    // Eine Zusage endet nur über die Abmeldung, sonst fehlt das Storno in der Abrechnung
    if (anmeldung?.status === AnmeldungStatus.BESTAETIGT || anmeldung?.abgemeldetAm) {
      throw new TRPCError({ code: 'BAD_REQUEST', message: 'Diese Anmeldung war schon bestätigt. Melde die Person ab.' })
    }

    const res = await prisma.anmeldung.update({
      where,
      data: {
        status: AnmeldungStatus.ABGELEHNT,
      },
    })

    await logActivity({
      type: 'UPDATE',
      description: begruendung ? `Anmeldung abgelehnt: ${begruendung}` : 'Anmeldung abgelehnt',
      subjectType: 'anmeldung',
      subjectId: res.id,
      causerId: options.ctx.accountId,
    })

    if (res.status == AnmeldungStatus.ABGELEHNT) {
      await sendeZurAnmeldung('ANMELDUNG_ABGELEHNT', id, { texte: { begruendung } })
      return {
        success: true,
      }
    }
  },
})
