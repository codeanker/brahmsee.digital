import { Role } from '@prisma/client'
import { TRPCError } from '@trpc/server'
import z from 'zod'

import prisma from '../../prisma.js'
import { defineProtectedMutateProcedure } from '../../types/defineProcedure.js'
import { getGliederungRequireAdmin } from '../../util/getGliederungRequireAdmin.js'
import { visibleVeranstaltungWhere } from '../veranstaltung/veranstaltung.schema.js'
import { unterveranstaltungCreateSchema } from './schema/unterveranstaltung.schema.js'
import { faqsUebernehmen, kopfSchema, neueMarketingseite } from './unterveranstaltungVorlage.js'

export const unterveranstaltungGliederungCreateProcedure = defineProtectedMutateProcedure({
  key: 'gliederungCreate',
  roleIds: [Role.ADMIN, Role.GLIEDERUNG_ADMIN],
  inputSchema: z.strictObject({
    data: unterveranstaltungCreateSchema,
    kopf: kopfSchema.optional(),
  }),
  async handler({ ctx, input }) {
    // check logged in user is admin of gliederung
    const gliederung = await getGliederungRequireAdmin(ctx.accountId)

    const existing = await prisma.unterveranstaltung.findFirst({
      where: {
        veranstaltungId: input.data.veranstaltungId,
        gliederungId: gliederung.id,
      },
    })
    if (existing !== null) {
      throw new TRPCError({
        code: 'BAD_REQUEST',
        message: 'Zu dieser Veranstaltung gibt es schon eine Ausschreibung der Gliederung.',
      })
    }

    const veranstaltung = await prisma.veranstaltung.findFirst({
      where: { AND: [{ id: input.data.veranstaltungId }, visibleVeranstaltungWhere(ctx)] },
      select: {
        meldebeginn: true,
        meldeschluss: true,
      },
    })
    if (veranstaltung === null) {
      throw new TRPCError({ code: 'NOT_FOUND' })
    }
    // check meldebegin is after parent meldebeginn
    if (new Date(input.data.meldebeginn) < veranstaltung.meldebeginn) {
      throw new TRPCError({
        message: 'Der Meldebeginn darf nicht vor dem Meldebeginn der übergeordneten Veranstaltung liegen',
        code: 'BAD_REQUEST',
      })
    }
    // check meldeschluss is before parent meldeschluss
    if (new Date(input.data.meldeschluss) > veranstaltung.meldeschluss) {
      throw new TRPCError({
        message: 'Der Meldeschluss darf nicht nach dem Meldeschluss der übergeordneten Veranstaltung liegen',
        code: 'BAD_REQUEST',
      })
    }

    const { landingSettings, faqs } = await neueMarketingseite(gliederung.id, input.data.veranstaltungId, input.kopf)
    return prisma.$transaction(async (tx) => {
      const unterveranstaltung = await tx.unterveranstaltung.create({
        data: {
          veranstaltung: {
            connect: {
              id: input.data.veranstaltungId,
            },
          },
          maxTeilnehmende: input.data.maxTeilnehmende,
          teilnahmegebuehr: input.data.teilnahmegebuehr,
          meldebeginn: input.data.meldebeginn,
          meldeschluss: input.data.meldeschluss,
          beschreibung: input.data.beschreibung,
          bedingungen: input.data.bedingungen,
          anreise: input.data.anreise,
          rueckreise: input.data.rueckreise,
          kontaktName: input.data.kontaktName,
          kontaktTelefon: input.data.kontaktTelefon,
          veroeffentlicht: input.data.veroeffentlicht,
          packliste: input.data.packliste,
          type: 'GLIEDERUNG',
          gliederung: {
            connect: {
              id: gliederung.id,
            },
          },
          landingSettings: { create: landingSettings },
        },
        select: {
          id: true,
        },
      })

      await faqsUebernehmen(tx, unterveranstaltung.id, faqs)
      return unterveranstaltung
    })
  },
})
