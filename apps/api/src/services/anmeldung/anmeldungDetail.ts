import { Role, type Prisma } from '@prisma/client'
import { TRPCError } from '@trpc/server'
import z from 'zod'

import prisma from '../../prisma.js'
import { defineProtectedQueryProcedure } from '../../types/defineProcedure.js'
import { managedAnmeldungWhere } from '../../util/accessScope.js'
import { getFileUrl } from '../file/helpers/getFileUrl.js'
import { getScope, scopeSchema } from './scope.js'

/**
 * Eine Anmeldung mit allen Angaben, dazu die vorige und nächste aus demselben Ausschnitt.
 */
export const anmeldungDetailProcedure = defineProtectedQueryProcedure({
  key: 'detail',
  roleIds: [Role.ADMIN, Role.GLIEDERUNG_ADMIN, Role.USER],
  inputSchema: z.strictObject({
    anmeldungId: z.string().uuid(),
    scope: scopeSchema,
  }),
  async handler({ ctx, input }) {
    const scope = getScope(ctx, input.scope)
    const anmeldung = await prisma.anmeldung.findFirst({
      where: { AND: [{ id: input.anmeldungId }, scope] },
      select: {
        id: true,
        status: true,
        createdAt: true,
        comment: true,
        uebernachtungsTage: true,
        mahlzeiten: { select: { id: true } },
        customFieldValues: { select: { value: true, field: true } },
        person: {
          select: {
            id: true,
            firstname: true,
            lastname: true,
            birthday: true,
            gender: true,
            email: true,
            telefon: true,
            gliederung: { select: { id: true, name: true, edv: true } },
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
            teilnahmegebuehr: true,
            gliederung: { select: { id: true, name: true } },
            landingSettings: {
              select: {
                heroImages: { select: { file: true }, orderBy: [{ position: 'asc' }, { id: 'asc' }], take: 1 },
              },
            },
            veranstaltung: {
              select: {
                id: true,
                name: true,
                beginn: true,
                ende: true,
                meldeschluss: true,
                ort: { select: { name: true } },
                mahlzeiten: { select: { id: true, type: true, date: true }, orderBy: { date: 'asc' } },
              },
            },
          },
        },
      },
    })
    if (anmeldung === null) {
      throw new TRPCError({ code: 'NOT_FOUND' })
    }

    // Reihenfolge wie in der Liste: die neueste zuerst, bei gleicher Zeit nach ID
    const { id, createdAt } = anmeldung
    const neighbour = (where: Prisma.AnmeldungWhereInput, created: 'asc' | 'desc', idOrder: 'asc' | 'desc') =>
      prisma.anmeldung.findFirst({
        where: { AND: [scope, where] },
        orderBy: [{ createdAt: created }, { id: idOrder }],
        select: { id: true },
      })
    const [vorige, naechste, verwaltet] = await Promise.all([
      neighbour({ OR: [{ createdAt: { gt: createdAt } }, { createdAt, id: { lt: id } }] }, 'asc', 'desc'),
      neighbour({ OR: [{ createdAt: { lt: createdAt } }, { createdAt, id: { gt: id } }] }, 'desc', 'asc'),
      ctx.account.role === Role.USER
        ? null
        : prisma.anmeldung.findFirst({ where: { AND: [{ id }, managedAnmeldungWhere(ctx)] }, select: { id: true } }),
    ])

    const { landingSettings, ...unterveranstaltung } = anmeldung.unterveranstaltung
    const bild = landingSettings?.heroImages[0]?.file

    return {
      ...anmeldung,
      unterveranstaltung,
      /** Erstes Bild der Marketingseite */
      bildUrl: bild ? await getFileUrl(bild) : null,
      vorigeId: vorige?.id ?? null,
      naechsteId: naechste?.id ?? null,
      /** Der Account entscheidet über diese Anmeldung und sieht Verlauf und Notizen */
      verwaltet: verwaltet !== null,
    }
  },
})
