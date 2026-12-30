import type { Prisma } from '@prisma/client'

/** Platzhalter einer neuen Ausschreibung. Solange er steht, gilt die Seite als noch nicht geschrieben. */
export const landingDefaults = {
  heroTitle: 'Es ist die Veranstaltung des Jahres',
  heroSubtitle: 'Pflege hier einen kurzen beschreibenden Untertitel ein.',
  eventDetailsTitle: 'Alle Details auf einen Blick',
  eventDetailsContent: 'Hier kannst du alle wichtigen Informationen zur Veranstaltung einsehen.',
  miscellaneousVisible: false,
  faqVisible: false,
} satisfies Prisma.UnterveranstaltungLandingSettingsCreateWithoutUnterveranstaltungInput
