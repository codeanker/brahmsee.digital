import { Prisma, Role } from '@prisma/client'
import z from 'zod'

import prisma from '../../prisma.js'
import { defineProtectedQueryProcedure } from '../../types/defineProcedure.js'
import { accessiblePersonWhere } from '../../util/accessScope.js'
import { verdeckeAngaben } from '../../util/angaben.js'
import { sichtbareAngabenJePerson } from './sichtbareAngabenJePerson.js'

export const personGetProcedure = defineProtectedQueryProcedure({
  key: 'get',
  roleIds: [Role.ADMIN, Role.GLIEDERUNG_ADMIN, Role.USER],
  inputSchema: z.strictObject({
    id: z.string().uuid(),
  }),
  handler: async ({ ctx, input }) => {
    const where: Prisma.PersonWhereUniqueInput = {
      AND: accessiblePersonWhere(ctx, 'ansehen'),
      id: input.id,
    }

    const person = await prisma.person.findUniqueOrThrow({
      where,
      select: {
        id: true,
        firstname: true,
        lastname: true,
        birthday: true,
        gender: true,
        email: true,
        telefon: true,
        address: {
          select: {
            zip: true,
            city: true,
            street: true,
            streetNumber: true,
            country: true,
            valid: true,
            lat: true,
            lon: true,
          },
        },
        nahrungsmittelIntoleranzen: true,
        weitereIntoleranzen: true,
        essgewohnheit: true,
        notfallkontakte: {
          select: {
            firstname: true,
            lastname: true,
            telefon: true,
            istErziehungsberechtigt: true,
          },
        },
        gliederung: true,
        photoId: true,
      },
    })
    const [angaben, bearbeitbar] = await Promise.all([
      sichtbareAngabenJePerson(ctx, [person.id]),
      prisma.person.count({ where: { AND: [{ id: person.id }, accessiblePersonWhere(ctx, 'bearbeiten')] } }),
    ])
    const sichtbar = angaben(person.id)
    return { ...verdeckeAngaben(person, sichtbar), sichtbar, darfBearbeiten: bearbeitbar > 0 }
  },
})
