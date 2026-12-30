import { Role } from '@prisma/client'
import z from 'zod'

import prisma from '../../prisma.js'
import { alterWhere, auswahlSchema } from '../../routes/exports/auswahl.js'
import { defineProtectedQueryProcedure } from '../../types/defineProcedure.js'
import { managedAnmeldungWhere, managedUnterveranstaltungWhere } from '../../util/accessScope.js'
import { visibleVeranstaltungWhere } from './veranstaltung.schema.js'

/** Wie viele Personen die Auswahl enthält und wer zuletzt was heruntergeladen hat */
export const veranstaltungExporteProcedure = defineProtectedQueryProcedure({
  key: 'exporte',
  roleIds: [Role.ADMIN, Role.GLIEDERUNG_ADMIN],
  inputSchema: z.strictObject({
    veranstaltungId: z.string().uuid(),
    unterveranstaltungId: z.string().uuid().optional(),
    ...auswahlSchema.shape,
  }),
  async handler({ ctx, input: { veranstaltungId, unterveranstaltungId, status, alter } }) {
    const { beginn, unterveranstaltungen } = await prisma.veranstaltung.findFirstOrThrow({
      where: { AND: [{ id: veranstaltungId }, visibleVeranstaltungWhere(ctx)] },
      select: {
        beginn: true,
        unterveranstaltungen: { where: managedUnterveranstaltungWhere(ctx), select: { id: true } },
      },
    })

    const [anzahl, zuletzt] = await Promise.all([
      prisma.anmeldung.count({
        where: {
          AND: [{ unterveranstaltung: { id: unterveranstaltungId, veranstaltungId } }, managedAnmeldungWhere(ctx), alterWhere(alter, beginn)],
          status,
        },
      }),
      prisma.activity.findMany({
        where: {
          type: 'OTHER',
          // Gliederungen sehen nur, was aus ihrer eigenen Ausschreibung geladen wurde
          subjectId: { in: [...(ctx.account.role === Role.ADMIN ? [veranstaltungId] : []), ...unterveranstaltungen.map(({ id }) => id)] },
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
