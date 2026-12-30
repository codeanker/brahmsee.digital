import z from 'zod'

import prisma from '../../prisma.js'
import { definePublicQueryProcedure } from '../../types/defineProcedure.js'
import { listFaqs } from '../faqs/faqListProcedure.js'
import { getFileUrl } from '../file/helpers/getFileUrl.js'

export const unterveranstaltungPublicGetProcedure = definePublicQueryProcedure({
  key: 'publicGet',
  inputSchema: z.strictObject({
    id: z.string().uuid(),
  }),
  async handler({ input }) {
    const unterveranstaltung = await prisma.unterveranstaltung.findUniqueOrThrow({
      where: {
        id: input.id,
        veranstaltung: { entwurf: false },
      },
      select: {
        id: true,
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
      unterveranstaltung.landingSettings?.heroImages.map(async (image) => {
        return {
          ...image.file,
          url: await getFileUrl(image.file),
        }
      }) ?? []
    )

    const [faqs, bestaetigtGesamt] = await Promise.all([
      listFaqs(input.id),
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
  },
})
