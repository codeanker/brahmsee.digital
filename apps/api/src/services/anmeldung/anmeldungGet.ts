import { Prisma, Role } from '@prisma/client'
import z from 'zod'

import prisma from '../../prisma.js'
import { defineProtectedQueryProcedure } from '../../types/defineProcedure.js'
import { accessibleAnmeldungWhere } from '../../util/accessScope.js'
import { sichtbareAngaben, verdeckeAngaben } from '../../util/angaben.js'

const select = {
  id: true,
  status: true,
  mahlzeiten: true,
  uebernachtungsTage: true,
  createdAt: true,
  accountId: true,
  comment: true,
  customFieldValues: {
    select: {
      id: true,
      value: true,
      field: true,
    },
  },
  person: {
    select: {
      id: true,
      firstname: true,
      lastname: true,
      birthday: true,
      gender: true,
      email: true,
      telefon: true,
      gliederung: {
        select: {
          id: true,
          name: true,
          edv: true,
          domain: true,
        },
      },
      essgewohnheit: true,
      nahrungsmittelIntoleranzen: true,
      weitereIntoleranzen: true,
      notfallkontakte: true,
      address: true,
      photoId: true,
    },
  },
  unterveranstaltung: {
    select: {
      id: true,
      beschreibung: true,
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
          meldeschluss: true,
        },
      },
    },
  },
} satisfies Prisma.AnmeldungSelect

export const anmeldungGetProcedure = defineProtectedQueryProcedure({
  key: 'get',
  roleIds: [Role.ADMIN, Role.GLIEDERUNG_ADMIN, Role.USER],
  inputSchema: z
    .strictObject({
      anmeldungId: z.string().uuid().optional(),
      personId: z.string().uuid().optional(),
    })
    .refine((input) => input.anmeldungId !== undefined || input.personId !== undefined, {
      message: 'anmeldungId oder personId muss angegeben sein',
    }),
  handler: async ({ ctx, input }) => {
    const requested: Prisma.AnmeldungWhereInput[] = []
    if (input.anmeldungId !== undefined) requested.push({ id: input.anmeldungId })
    if (input.personId !== undefined) requested.push({ personId: input.personId })

    const anmeldungen = await prisma.anmeldung.findMany({
      where: { AND: [{ OR: requested }, accessibleAnmeldungWhere(ctx, 'ansehen')] },
      select,
    })
    return anmeldungen.map(({ accountId, person, ...anmeldung }) => {
      const { veranstaltung, gliederung } = anmeldung.unterveranstaltung
      const sichtbar = sichtbareAngaben(ctx, {
        accountId,
        veranstaltungId: veranstaltung.id,
        gliederungId: gliederung.id,
      })
      return { ...anmeldung, person: verdeckeAngaben(person, sichtbar) }
    })
  },
})
