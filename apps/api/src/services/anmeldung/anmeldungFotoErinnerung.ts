import { AnmeldungStatus } from '@prisma/client'
import z from 'zod'
import { randomUUID } from 'node:crypto'

import { dayjs } from '@codeanker/helpers'
import prisma from '../../prisma.js'
import { defineProtectedMutateProcedure } from '../../types/defineProcedure.js'
import { managedAnmeldungWhere } from '../../util/accessScope.js'
import logActivity from '../../util/activity.js'
import { sendMail } from '../../util/mail.js'
import { getScope, scopeSchema } from './scope.js'

export const fotoErinnerungText = 'Erinnerung an fehlendes Foto verschickt'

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
        ],
      },
      select: {
        id: true,
        accessToken: true,
        person: { select: { firstname: true, lastname: true, email: true } },
        unterveranstaltung: {
          select: {
            id: true,
            gliederung: { select: { name: true } },
            veranstaltung: { select: { name: true, hostname: { select: { hostname: true } } } },
          },
        },
      },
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
    for (const { id, person, unterveranstaltung, ...anmeldung } of anmeldungen) {
      const hostname = unterveranstaltung.veranstaltung.hostname?.hostname
      if (zuletztErinnert.has(id) || hostname === undefined) continue

      const accessToken = anmeldung.accessToken ?? randomUUID()
      if (anmeldung.accessToken === null) {
        await prisma.anmeldung.update({ where: { id }, data: { accessToken } })
      }
      const mail = await sendMail({
        to: person.email,
        subject: `Foto für ${unterveranstaltung.veranstaltung.name} fehlt noch`,
        categories: ['anmeldung', 'foto-erinnerung'],
        template: 'photo-reminder',
        variables: {
          name: `${person.firstname} ${person.lastname}`,
          gliederung: unterveranstaltung.gliederung.name,
          veranstaltung: unterveranstaltung.veranstaltung.name,
          hostname,
          unterveranstaltungId: unterveranstaltung.id,
          anmeldungId: id,
          accessToken,
        },
      })
      if (mail === undefined) continue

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
