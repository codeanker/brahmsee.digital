import z from 'zod'

import prisma from '../../prisma.js'
import { defineProtectedQueryProcedure } from '../../types/defineProcedure.js'
import { managedUnterveranstaltungWhere } from '../../util/accessScope.js'

export const unterveranstaltungVerwaltungGetProcedure = defineProtectedQueryProcedure({
  key: 'verwaltungGet',
  recht: '*',
  inputSchema: z.strictObject({
    id: z.string().uuid(),
  }),
  async handler(options) {
    return await prisma.unterveranstaltung.findUniqueOrThrow({
      where: {
        id: options.input.id,
        AND: managedUnterveranstaltungWhere(options.ctx, '*'),
      },
      select: {
        id: true,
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
        type: true,
        gliederung: {
          select: {
            id: true,
            name: true,
            edv: true,
          },
        },
        veranstaltung: {
          select: {
            id: true,
            name: true,
            fotoAbfragen: true,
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
            tshirts: { select: { aktiv: true } },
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
          orderBy: {
            id: 'asc',
          },
        },
      },
    })
  },
})
