import { AnmeldungStatus } from '@prisma/client'
import z from 'zod'

import prisma from '../../prisma.js'
import { defineProtectedMutateProcedure } from '../../types/defineProcedure.js'
import { requireManagedAnmeldung } from '../../util/accessScope.js'
import logActivity from '../../util/activity.js'
import { sendMail } from '../../util/mail.js'

export const anmeldungVerwaltungAnnehmenProcedure = defineProtectedMutateProcedure({
  key: 'verwaltungAnnehmen',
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
        beitragAbweichend: true,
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

    if (anmeldung?.status === AnmeldungStatus.BESTAETIGT) {
      return "Status ist bereits 'BESTAETIGT'"
    }

    const res = await prisma.anmeldung.update({
      where,
      data: {
        status: AnmeldungStatus.BESTAETIGT,
        // Wer wieder mitfährt, zahlt kein Storno mehr
        abgemeldetAm: null,
        abmeldegrund: null,
        stornoAbweichend: null,
        ...(anmeldung?.beitragAbweichend == null ? { abweichungBegruendung: null } : {}),
      },
    })

    await logActivity({
      type: 'UPDATE',
      description: 'Anmeldung bestätigt',
      subjectType: 'anmeldung',
      subjectId: res.id,
      causerId: options.ctx.accountId,
    })

    if (res.status == AnmeldungStatus.BESTAETIGT) {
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
        subject: 'Anmeldung bestätigt',
        categories: ['anemldung', 'bestaetigung'],
        template: 'registration-confirmed',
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
