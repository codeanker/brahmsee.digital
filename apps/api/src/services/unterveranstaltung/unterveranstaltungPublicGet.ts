import type { Prisma } from '@prisma/client'
import z from 'zod'

import type { Context } from '../../context.js'
import prisma from '../../prisma.js'
import { definePublicQueryProcedure } from '../../types/defineProcedure.js'
import { managedUnterveranstaltungWhere } from '../../util/accessScope.js'
import { listFaqs } from '../faqs/faqListProcedure.js'
import { getFileUrl } from '../file/helpers/getFileUrl.js'

/**
 * Veröffentlichte Seiten sieht jeder, andere nur, wer sie verwaltet oder einen gültigen Anmeldelink hat.
 */
function sichtbarWhere(ctx: Context, token: string | undefined): Prisma.UnterveranstaltungWhereInput {
  const where: Prisma.UnterveranstaltungWhereInput[] = [{ veroeffentlicht: true, veranstaltung: { entwurf: false } }]
  if (token !== undefined) {
    where.push({
      veranstaltung: { entwurf: false },
      OR: [
        { AnmeldungLink: { some: { accessToken: token, usedAt: null } } },
        // Wer über den Link angemeldet wurde, lädt danach noch sein Foto hoch
        { Anmeldung: { some: { accessToken: token } } },
      ],
    })
  }
  if (ctx.authenticated && ctx.account.role !== 'USER') {
    where.push({ AND: [{ veranstaltung: { entwurf: false } }, managedUnterveranstaltungWhere(ctx)] })
  }
  return { OR: where }
}

/** Alles, was die Marketingseite zeigt */
export async function ladeMarketingseite(where: Prisma.UnterveranstaltungWhereUniqueInput) {
  const unterveranstaltung = await prisma.unterveranstaltung.findUniqueOrThrow({
    where,
    select: {
      id: true,
      veroeffentlicht: true,
      kontaktName: true,
      kontaktTelefon: true,
      veranstaltungId: true,
      meldebeginn: true,
      meldeschluss: true,
      maxTeilnehmende: true,
      teilnahmegebuehr: true,
      type: true,
      veranstaltung: {
        select: {
          name: true,
          beginn: true,
          ende: true,
          ort: {
            select: {
              name: true,
            },
          },
          datenschutz: true,
          teilnahmeBedingungenPublic: true,
          zielgruppe: true,
          hostname: true,
          maxTeilnehmende: true,
          _count: { select: { mahlzeiten: true } },
        },
      },
      gliederung: {
        select: {
          id: true,
          name: true,
        },
      },
      landingSettings: {
        select: {
          heroTitle: true,
          heroSubtitle: true,
          heroImages: {
            orderBy: [{ position: 'asc' }, { id: 'asc' }],
            select: {
              fileId: true,
              name: true,
              file: true,
            },
          },
          eventDetailsTitle: true,
          eventDetailsContent: true,
          miscellaneousVisible: true,
          miscellaneousTitle: true,
          miscellaneousSubtitle: true,
          miscellaneousItems: {
            orderBy: [{ position: 'asc' }, { id: 'asc' }],
            select: {
              title: true,
              content: true,
            },
          },
          faqVisible: true,
          faqEmail: true,
          instagramVisible: true,
          instagramUrl: true,
          facebookVisible: true,
          facebookUrl: true,
        },
      },
      _count: {
        select: {
          Anmeldung: {
            where: {
              status: 'BESTAETIGT',
            },
          },
        },
      },
      beschreibung: true,
      bedingungen: true,
      documents: {
        select: {
          name: true,
          fileId: true,
        },
      },
    },
  })

  const heroImages = await Promise.all(
    unterveranstaltung.landingSettings?.heroImages.map(async ({ name, fileId, file }) => ({
      name,
      fileId,
      url: await getFileUrl(file),
    })) ?? []
  )

  const [faqs, bestaetigtGesamt] = await Promise.all([
    listFaqs(unterveranstaltung.id),
    prisma.anmeldung.count({
      where: {
        status: 'BESTAETIGT',
        unterveranstaltung: { veranstaltungId: unterveranstaltung.veranstaltungId },
      },
    }),
  ])
  const { maxTeilnehmende, veranstaltung, _count } = unterveranstaltung

  return {
    ...unterveranstaltung,
    /** Es gilt die engere Grenze: die der Ausschreibung oder die der ganzen Veranstaltung */
    freiePlaetze: Math.max(
      0,
      Math.min(maxTeilnehmende - _count.Anmeldung, veranstaltung.maxTeilnehmende - bestaetigtGesamt)
    ),
    heroImages,
    faqs,
  }
}

export const unterveranstaltungPublicGetProcedure = definePublicQueryProcedure({
  key: 'publicGet',
  inputSchema: z.strictObject({
    id: z.string().uuid(),
    /** Aus einem Anmeldelink oder einer Anmeldung */
    token: z.string().uuid().optional(),
  }),
  handler: ({ ctx, input }) => ladeMarketingseite({ id: input.id, AND: sichtbarWhere(ctx, input.token) }),
})
