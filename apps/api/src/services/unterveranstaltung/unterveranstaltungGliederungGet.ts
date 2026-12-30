import { Role } from '@prisma/client'
import z from 'zod'

import prisma from '../../prisma.js'
import { defineProtectedQueryProcedure } from '../../types/defineProcedure.js'
import { managedUnterveranstaltungWhere } from '../../util/accessScope.js'

export const unterveranstaltungGliederungGetProcedure = defineProtectedQueryProcedure({
  key: 'gliederungGet',
  roleIds: [Role.ADMIN, Role.GLIEDERUNG_ADMIN],
  inputSchema: z.strictObject({
    id: z.string().uuid(),
  }),
  handler: (options) =>
    prisma.unterveranstaltung.findUniqueOrThrow({
      where: {
        id: options.input.id,
        AND: managedUnterveranstaltungWhere(options.ctx),
      },
      select: {
        id: true,
        type: true,
        beschreibung: true,
        bedingungen: true,
        anreise: true,
        rueckreise: true,
        kontaktName: true,
        kontaktTelefon: true,
        veroeffentlicht: true,
        packliste: true,
        maxTeilnehmende: true,
        teilnahmegebuehr: true,
        meldebeginn: true,
        meldeschluss: true,
        veranstaltung: {
          select: {
            id: true,
            name: true,
            beginn: true,
            ende: true,
            ort: true,
            meldebeginn: true,
            meldeschluss: true,
            maxTeilnehmende: true,
            teilnahmegebuehr: true,
            beschreibung: true,
            zielgruppe: true,
            teilnahmeBedingungen: true,
            teilnahmeBedingungenPublic: true,
            datenschutz: true,
            hostname: true,
          },
        },
        gliederung: {
          select: {
            id: true,
            name: true,
            edv: true,
          },
        },
        documents: {
          select: {
            id: true,
            name: true,
            description: true,
            fileId: true,
            file: {
              select: {
                id: true,
                filename: true,
                mimetype: true,
                createdAt: true,
              },
            },
          },
        },
      },
    }),
})
