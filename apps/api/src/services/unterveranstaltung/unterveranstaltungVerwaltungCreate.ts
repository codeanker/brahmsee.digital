import { UnterveranstaltungType } from '@prisma/client'
import z from 'zod'

import prisma from '../../prisma.js'
import { defineProtectedMutateProcedure } from '../../types/defineProcedure.js'
import { unterveranstaltungCreateSchema } from './schema/unterveranstaltung.schema.js'
import { faqsUebernehmen, kopfSchema, neueMarketingseite } from './unterveranstaltungVorlage.js'
import { TRPCError } from '@trpc/server'
import { requireVeranstaltung } from '../../util/zugriff.js'

const unterveranstaltungVerwaltungCreateSchema = unterveranstaltungCreateSchema.extend({
  gliederungId: z.string().uuid(),
  type: z.nativeEnum(UnterveranstaltungType),
})

export const unterveranstaltungVerwaltungCreateProcedure = defineProtectedMutateProcedure({
  key: 'verwaltungCreate',
  recht: 'ausschreibungen.bearbeiten',
  inputSchema: z.strictObject({
    data: unterveranstaltungVerwaltungCreateSchema,
    kopf: kopfSchema.optional(),
  }),
  async handler({ ctx, input }) {
    requireVeranstaltung(ctx, 'ausschreibungen.bearbeiten', input.data.veranstaltungId)

    if (input.data.type !== 'CREW') {
      const existing = await prisma.unterveranstaltung.findFirst({
        where: {
          veranstaltungId: input.data.veranstaltungId,
          gliederungId: input.data.gliederungId,
        },
      })
      if (existing !== null) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'Zu dieser Veranstaltung gibt es schon eine Ausschreibung der Gliederung.',
        })
      }
    }

    const { landingSettings, faqs } = await neueMarketingseite(input.data.gliederungId, input.data.veranstaltungId, input.kopf)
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
          type: input.data.type,
          gliederung: {
            connect: {
              id: input.data.gliederungId,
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
