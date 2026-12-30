import { AnmeldungStatus } from '@prisma/client'
import { TRPCError } from '@trpc/server'
import z from 'zod'

import prisma from '../../prisma.js'
import { defineProtectedMutateProcedure } from '../../types/defineProcedure.js'
import { requireManagedAnmeldung } from '../../util/accessScope.js'
import logActivity from '../../util/activity.js'
import { sendMail } from '../../util/mail.js'

export const anmeldungVerwaltungAblehnenProcedure = defineProtectedMutateProcedure({
  key: 'verwaltungAblehnen',
  recht: 'anmeldungen.entscheiden',
  inputSchema: z.strictObject({
    anmeldungId: z.string().uuid(),
  }),
  async handler(options) {
    const { id } = await requireManagedAnmeldung(options.ctx, 'anmeldungen.entscheiden', options.input.anmeldungId)
    const where = { id }

    const anmeldung = await prisma.anmeldung.findUnique({
      where,
      select: {
        status: true,
        abgemeldetAm: true,
        unterveranstaltung: {
          select: {
            gliederung: { select: { name: true } },
            veranstaltung: {
              select: {
                name: true,
                hostname: {
                  select: {
                    hostname: true,
                  },
                },
              },
            },
          },
        },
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
      description: 'Anmeldung abgelehnt',
      subjectType: 'anmeldung',
      subjectId: res.id,
      causerId: options.ctx.accountId,
    })

    if (res.status == AnmeldungStatus.ABGELEHNT) {
      const person = await prisma.person.findUnique({
        where: {
          id: res.personId,
        },
        select: {
          firstname: true,
          lastname: true,
          email: true,
          gliederung: {
            select: {
              name: true,
            },
          },
        },
      })
      if (!person) {
        throw new Error('Person not found')
      }
      await sendMail({
        to: person.email,
        subject: 'Anmeldung abgelehnt',
        categories: ['anemldung', 'abgelehnt'],
        template: 'registration-rejected',
        variables: {
          name: `${person.firstname} ${person.lastname}`,
          gliederung: person.gliederung?.name ?? anmeldung!.unterveranstaltung.gliederung.name,
          veranstaltung: anmeldung!.unterveranstaltung.veranstaltung.name,
          hostname: anmeldung!.unterveranstaltung.veranstaltung.hostname?.hostname ?? 'brahmsee.digital',
        },
      })
      return {
        success: true,
      }
    }
  },
})
