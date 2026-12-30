import { Role } from '@prisma/client'
import z from 'zod'

import prisma from '../../prisma.js'
import { alterWhere, auswahlSchema } from '../../routes/exports/auswahl.js'
import { defineProtectedQueryProcedure } from '../../types/defineProcedure.js'

/** Wie viele Personen die Auswahl enthält und wer zuletzt was heruntergeladen hat */
export const veranstaltungExporteProcedure = defineProtectedQueryProcedure({
  key: 'exporte',
  roleIds: [Role.ADMIN],
  inputSchema: z.strictObject({
    veranstaltungId: z.string().uuid(),
    unterveranstaltungId: z.string().uuid().optional(),
    ...auswahlSchema.shape,
  }),
  async handler({ input: { veranstaltungId, unterveranstaltungId, status, alter } }) {
    const { beginn, unterveranstaltungen } = await prisma.veranstaltung.findUniqueOrThrow({
      where: { id: veranstaltungId },
      select: { beginn: true, unterveranstaltungen: { select: { id: true } } },
    })

    const [anzahl, zuletzt] = await Promise.all([
      prisma.anmeldung.count({
        where: {
          AND: [{ unterveranstaltung: { id: unterveranstaltungId, veranstaltungId } }, alterWhere(alter, beginn)],
          status,
        },
      }),
      prisma.activity.findMany({
        where: {
          type: 'OTHER',
          subjectId: { in: [veranstaltungId, ...unterveranstaltungen.map(({ id }) => id)] },
          description: { endsWith: ' heruntergeladen' },
        },
        orderBy: { createdAt: 'desc' },
        take: 5,
        select: {
          id: true,
          createdAt: true,
          description: true,
          causer: { select: { person: { select: { firstname: true, lastname: true } } } },
        },
      }),
    ])

    return {
      anzahl,
      zuletzt: zuletzt.map(({ id, createdAt, description, causer }) => ({
        id,
        createdAt,
        name: description?.replace(/ heruntergeladen$/, '') ?? '',
        person: causer ? `${causer.person.firstname} ${causer.person.lastname}` : null,
      })),
    }
  },
})
