import { type Prisma } from '@prisma/client'
import { TRPCError } from '@trpc/server'
import z from 'zod'

import prisma from '../../prisma.js'
import { defineProtectedQueryProcedure } from '../../types/defineProcedure.js'
import { visibleVeranstaltungWhere } from '../veranstaltung/veranstaltung.schema.js'
import { gestaltungDerVeranstaltung, gestaltungSelect } from './gestaltung.js'
import { landingDefaults } from './landingDefaults.js'
import { hatRechtFuer, requireGliederungId } from '../../util/zugriff.js'

/** Die letzte Ausschreibung der Gliederung, deren Texte in die neue übernommen werden */
function letzteAusschreibung(gliederungId: string) {
  return prisma.unterveranstaltung.findFirst({
    where: { gliederungId, type: 'GLIEDERUNG' },
    orderBy: [{ veranstaltung: { beginn: 'desc' } }, { id: 'desc' }],
    select: {
      bedingungen: true,
      kontaktName: true,
      kontaktTelefon: true,
      packliste: true,
      landingSettings: {
        select: {
          heroTitle: true,
          heroSubtitle: true,
          eventDetailsTitle: true,
          eventDetailsContent: true,
          miscellaneousTitle: true,
          miscellaneousSubtitle: true,
          faqVisible: true,
          faqEmail: true,
          instagramUrl: true,
          facebookUrl: true,
          miscellaneousItems: {
            orderBy: [{ position: 'asc' }, { id: 'asc' }],
            select: { title: true, content: true, position: true, zeichnung: true },
          },
        },
      },
      faqs: {
        orderBy: [{ position: 'asc' }, { id: 'asc' }],
        select: { question: true, answer: true, position: true, category: { select: { name: true } } },
      },
    },
  })
}

/** Kopf der Marketingseite, bis die Gliederung ihn selbst schreibt */
function kopfVorschlag(veranstaltung: { name: string }) {
  return { heroTitle: 'Ab an den Brahmsee', heroSubtitle: `${veranstaltung.name} mit deiner Ortsgruppe.` }
}

export const kopfSchema = z.strictObject({
  heroTitle: z.string().trim().min(1).max(200),
  heroSubtitle: z.string().trim().max(500),
})

/**
 * Text, Gründe und Fragen einer neuen Marketingseite, übernommen aus der letzten Ausschreibung der Gliederung.
 * Stil, Farbwelt und Zeichnung der Seite kommen von der neuen Veranstaltung.
 */
export async function neueMarketingseite(
  gliederungId: string,
  veranstaltungId: string,
  kopf?: z.infer<typeof kopfSchema>
) {
  const [letzte, veranstaltung] = await Promise.all([
    letzteAusschreibung(gliederungId),
    prisma.veranstaltung.findUniqueOrThrow({
      where: { id: veranstaltungId },
      select: { name: true, beschreibung: true },
    }),
  ])
  const { miscellaneousItems = [], ...texte } = letzte?.landingSettings ?? {}
  const landingSettings: Prisma.UnterveranstaltungLandingSettingsCreateWithoutUnterveranstaltungInput = {
    ...landingDefaults,
    ...(veranstaltung.beschreibung ? { eventDetailsContent: veranstaltung.beschreibung } : {}),
    ...texte,
    ...kopfVorschlag(veranstaltung),
    ...kopf,
    miscellaneousVisible: miscellaneousItems.length > 0,
    miscellaneousItems: { create: miscellaneousItems },
  }
  return { landingSettings, faqs: letzte?.faqs ?? [] }
}

export async function faqsUebernehmen(
  tx: Prisma.TransactionClient,
  unterveranstaltungId: string,
  faqs: Awaited<ReturnType<typeof neueMarketingseite>>['faqs']
) {
  for (const { question, answer, position, category } of faqs) {
    await tx.faq.create({
      data: {
        question,
        answer,
        position,
        unterveranstaltung: { connect: { id: unterveranstaltungId } },
        category: {
          connectOrCreate: {
            where: { name_unterveranstaltungId: { name: category.name, unterveranstaltungId } },
            create: { name: category.name, unterveranstaltungId },
          },
        },
      },
    })
  }
}

/** Was beim Anlegen einer Ausschreibung schon feststeht und was als Vorschlag im Formular steht */
export const unterveranstaltungVorlageProcedure = defineProtectedQueryProcedure({
  key: 'vorlage',
  recht: 'ausschreibungen.bearbeiten',
  inputSchema: z.strictObject({ veranstaltungId: z.string().uuid() }),
  async handler({ ctx, input: { veranstaltungId } }) {
    const [veranstaltung, belegt, gliederung] = await Promise.all([
      prisma.veranstaltung.findFirst({
        where: { AND: [{ id: veranstaltungId }, visibleVeranstaltungWhere(ctx)] },
        select: {
          id: true,
          ...gestaltungSelect,
          art: true,
          name: true,
          beginn: true,
          ende: true,
          meldebeginn: true,
          meldeschluss: true,
          maxTeilnehmende: true,
          teilnahmegebuehr: true,
          zielgruppe: true,
          ort: { select: { name: true } },
          _count: { select: { mahlzeiten: { where: { nurCrew: false } } } },
        },
      }),
      prisma.anmeldung.count({ where: { status: 'BESTAETIGT', unterveranstaltung: { veranstaltungId } } }),
      // Mit einer Rolle in der Veranstaltung wählt man die Gliederung erst im Formular
      hatRechtFuer(ctx, 'ausschreibungen.bearbeiten', { veranstaltungId })
        ? null
        : prisma.gliederung.findUniqueOrThrow({ where: { id: requireGliederungId(ctx, 'ausschreibungen.bearbeiten') } }),
    ])
    if (veranstaltung === null) throw new TRPCError({ code: 'NOT_FOUND' })
    const letzte = gliederung && (await letzteAusschreibung(gliederung.id))

    return {
      veranstaltung,
      gestaltung: gestaltungDerVeranstaltung(veranstaltung),
      gliederung: gliederung && { id: gliederung.id, name: gliederung.name },
      freiePlaetze: Math.max(0, veranstaltung.maxTeilnehmende - belegt),
      kopf: kopfVorschlag(veranstaltung),
      angaben: {
        bedingungen: letzte?.bedingungen ?? '',
        kontaktName: letzte?.kontaktName ?? '',
        kontaktTelefon: letzte?.kontaktTelefon ?? '',
        packliste: letzte?.packliste ?? [],
      },
    }
  },
})
