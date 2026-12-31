import { Prisma } from '@prisma/client'
import { z } from 'zod'
import prisma from '../../prisma.js'
import { defineProtectedQueryProcedure } from '../../types/defineProcedure.js'
import { managedAnmeldungWhere, managedUnterveranstaltungWhere } from '../../util/accessScope.js'
import { visibleVeranstaltungWhere } from './veranstaltung.schema.js'

export const veranstaltungSelect: Prisma.VeranstaltungSelect = {
  id: true,
  name: true,
  art: true,
  entwurf: true,
  fotoAbfragen: true,
  beginn: true,
  ende: true,
  aufbauBeginn: true,
  ort: {
    select: {
      name: true,
      id: true,
    },
  },
  beschreibung: true,
  datenschutz: true,
  teilnahmeBedingungen: true,
  teilnahmeBedingungenPublic: true,
  zielgruppe: true,
  meldebeginn: true,
  meldeschluss: true,
  maxTeilnehmende: true,
  teilnahmegebuehr: true,
  hostname: {
    select: {
      id: true,
      hostname: true,
    },
  },
}

export const unterveranstaltungSelect: Prisma.UnterveranstaltungSelect = {
  id: true,
  maxTeilnehmende: true,
  teilnahmegebuehr: true,
  meldebeginn: true,
  meldeschluss: true,
  beschreibung: true,
  bedingungen: true,
  gliederungId: true,
  _count: {
    select: {
      Anmeldung: {
        where: {
          status: {
            equals: 'BESTAETIGT',
          },
        },
      },
    },
  },
}

export const veranstaltungListProcedure = defineProtectedQueryProcedure({
  key: 'list',
  recht: '*',
  inputSchema: z.void(),
  async handler({ ctx }) {
    const data = await prisma.veranstaltung.findMany({
      where: visibleVeranstaltungWhere(ctx),
      select: {
        ...veranstaltungSelect,
        unterveranstaltungen: {
          where: managedUnterveranstaltungWhere(ctx, '*'),
          select: unterveranstaltungSelect,
        },
      },
    })

    const offen = await prisma.anmeldung.groupBy({
      by: ['unterveranstaltungId'],
      where: { AND: [managedAnmeldungWhere(ctx, '*'), { status: 'OFFEN' }] },
      _count: true,
    })
    const offenJeAusschreibung = new Map(offen.map((o) => [o.unterveranstaltungId, o._count]))

    const mapped = data.map((v) => {
      return {
        ...v,
        anzahlOffen: v.unterveranstaltungen.reduce((sum, { id }) => sum + (offenJeAusschreibung.get(id) ?? 0), 0),
        anzahlAnmeldungen: v.unterveranstaltungen.reduce((a, b) => a + b._count.Anmeldung, 0),
      }
    })

    return mapped
  },
})
