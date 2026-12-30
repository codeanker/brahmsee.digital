import { AnmeldungStatus, Role } from '@prisma/client'
import z from 'zod'

import prisma from '../../prisma.js'
import { defineProtectedMutateProcedure } from '../../types/defineProcedure.js'
import { requireManagedAnmeldung } from '../../util/accessScope.js'
import logActivity from '../../util/activity.js'
import { sendMail } from '../../util/mail.js'

export const anmeldungVerwaltungStornoProcedure = defineProtectedMutateProcedure({
  key: 'verwaltungStorno',
  roleIds: [Role.ADMIN, Role.GLIEDERUNG_ADMIN],
  inputSchema: z.strictObject({
    anmeldungId: z.string().uuid(),
  }),
  async handler(options) {
    const { id } = await requireManagedAnmeldung(options.ctx, options.input.anmeldungId)
    const where = { id }

    const anmeldung = await prisma.anmeldung.findUnique({
      where,
      select: {
        status: true,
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

    if (anmeldung?.status === AnmeldungStatus.STORNIERT) {
      return "Status ist bereits 'STORNIERT'"
    }

    const res = await prisma.anmeldung.update({
      where,
      data: {
        status: AnmeldungStatus.STORNIERT,
      },
    })

    await logActivity({
      type: 'UPDATE',
      description: 'Anmeldung storniert',
      subjectType: 'anmeldung',
      subjectId: res.id,
      causerId: options.ctx.accountId,
    })

    if (res.status == AnmeldungStatus.STORNIERT) {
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
        subject: 'Anmeldung storniert',
        categories: ['anemldung', 'storno'],
        template: 'registration-canceled',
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
