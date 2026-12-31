import { GrundZeichnung } from '@prisma/client'
import z from 'zod'

import prisma from '../../prisma.js'
import { defineProtectedMutateProcedure, defineProtectedQueryProcedure } from '../../types/defineProcedure.js'
import { requireManagedUnterveranstaltung, requireOwnNewFiles } from '../../util/accessScope.js'
import { gestaltungSchema, gruendeNachZeichnung } from './gestaltung.js'
import { landingDefaults } from './landingDefaults.js'
import { ladeMarketingseite } from './unterveranstaltungPublicGet.js'

/** Die Marketingseite zum Bearbeiten, auch wenn sie noch nicht veröffentlicht ist */
export const unterveranstaltungMarketingGetProcedure = defineProtectedQueryProcedure({
  key: 'marketingGet',
  recht: 'ausschreibungen.ansehen',
  inputSchema: z.strictObject({ id: z.string().uuid() }),
  async handler({ ctx, input: { id } }) {
    await requireManagedUnterveranstaltung(ctx, 'ausschreibungen.ansehen', id)
    const seite = await ladeMarketingseite({ id })
    const { eventDetailsContent } = seite.landingSettings ?? landingDefaults
    return {
      ...seite,
      /** Für die Vorschau, solange die Auswahl noch nicht gespeichert ist */
      gruendeNachZeichnung,
      /** Der Platzhalter einer neuen Ausschreibung zählt nicht als Text */
      ohneText: ['', '<p></p>', landingDefaults.eventDetailsContent].includes(eventDetailsContent),
    }
  },
})

const text = (max: number) => z.string().trim().max(max)
const webadresse = text(300).refine((url) => url === '' || /^https?:\/\//i.test(url), {
  message: 'Die Adresse beginnt mit https://',
})

export const unterveranstaltungMarketingPatchProcedure = defineProtectedMutateProcedure({
  key: 'marketingPatch',
  recht: 'ausschreibungen.bearbeiten',
  inputSchema: z.strictObject({
    id: z.string().uuid(),
    data: z
      .strictObject({
        veroeffentlicht: z.boolean(),
        ...gestaltungSchema,
        heroTitle: text(200).min(1),
        heroSubtitle: text(500),
        /** Ersetzt alle Bilder, in dieser Reihenfolge */
        bilder: z.array(z.strictObject({ fileId: z.string().uuid(), name: text(200) })).max(4),
        eventDetailsTitle: text(200),
        eventDetailsContent: text(20_000),
        /** Leer steht dort „Drei Gründe“ */
        miscellaneousTitle: text(200),
        miscellaneousSubtitle: text(500),
        miscellaneousVisible: z.boolean(),
        /** Ersetzt alle Gründe, in dieser Reihenfolge */
        gruende: z
          .array(
            z.strictObject({
              title: text(200).min(1),
              content: text(1000),
              /** `null` passt zur Zeichnung der Seite */
              zeichnung: z.nativeEnum(GrundZeichnung).nullish(),
            })
          )
          .max(10),
        faqVisible: z.boolean(),
        faqEmail: z.union([z.literal(''), z.string().trim().email()]),
        kontaktName: text(200),
        kontaktTelefon: text(50),
        instagramUrl: webadresse,
        facebookUrl: webadresse,
      })
      .partial(),
  }),
  async handler({ ctx, input: { id, data } }) {
    await requireManagedUnterveranstaltung(ctx, 'ausschreibungen.bearbeiten', id)
    const { veroeffentlicht, kontaktName, kontaktTelefon, bilder, gruende, ...texte } = data

    const vorhandene = await prisma.unterveranstaltungLandingImages.findMany({
      where: { unterveranstaltungLandingSettingsId: id },
      select: { fileId: true },
    })
    const neue = (bilder ?? []).filter(({ fileId }) => !vorhandene.some((bild) => bild.fileId === fileId))
    await requireOwnNewFiles(
      ctx.accountId,
      neue.map(({ fileId }) => fileId)
    )

    // Ohne eigene Angabe richtet sich die Sichtbarkeit danach, ob es Gründe gibt
    const sichtbar = gruende ? { miscellaneousVisible: texte.miscellaneousVisible ?? gruende.length > 0 } : {}

    await prisma.$transaction(async (tx) => {
      await tx.unterveranstaltung.update({
        where: { id },
        data: { veroeffentlicht, kontaktName, kontaktTelefon },
      })
      // Ältere Ausschreibungen haben noch keine Texte
      await tx.unterveranstaltungLandingSettings.upsert({
        where: { unterveranstaltungId: id },
        create: { ...landingDefaults, ...texte, ...sichtbar, unterveranstaltungId: id },
        update: { ...texte, ...sichtbar },
      })
      if (gruende) {
        await tx.unterveranstaltungLandingMiscellaneous.deleteMany({
          where: { unterveranstaltungLandingSettingsId: id },
        })
        await tx.unterveranstaltungLandingMiscellaneous.createMany({
          data: gruende.map((grund, position) => ({ ...grund, position, unterveranstaltungLandingSettingsId: id })),
        })
      }
      if (bilder) {
        await tx.unterveranstaltungLandingImages.deleteMany({
          where: { unterveranstaltungLandingSettingsId: id, fileId: { notIn: bilder.map(({ fileId }) => fileId) } },
        })
        for (const [position, { fileId, name }] of bilder.entries()) {
          await tx.unterveranstaltungLandingImages.upsert({
            where: { fileId },
            create: { fileId, name, position, unterveranstaltungLandingSettingsId: id },
            update: { name, position },
          })
        }
      }
    })
  },
})
