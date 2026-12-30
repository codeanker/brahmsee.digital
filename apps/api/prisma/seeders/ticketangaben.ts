import { PrismaClient } from '@prisma/client'

import { landingDefaults } from '../../src/services/unterveranstaltung/landingDefaults.js'

import { beginn, edv, testLogins, veranstaltungsname } from './daten.js'
import type { Seeder } from './index.js'

const aufgaben: Record<string, string> = {
  Badeerlaubnis: 'Badeerlaubnis ausdrucken und mitgeben',
  Packliste: 'Packliste durchgehen',
}

/** Anreise, Packliste und Kontakt für die Tickets der Testfamilie und eine zweite Fahrt der Gliederung */
const createTicketangaben: Seeder = async (prisma: PrismaClient) => {
  const gliederung = { edv: edv.eckernfoerde }
  // Eigene Änderungen bleiben stehen
  await prisma.unterveranstaltung.updateMany({
    where: { gliederung, veranstaltung: { name: veranstaltungsname }, anreise: null },
    data: {
      anreise: 'Bus ab Busbahnhof Eckernförde,\nFreitag um 15:30 Uhr',
      rueckreise: 'Rückkehr am Montag gegen 14 Uhr',
      kontaktName: 'Wiebke Struve',
      packliste: [
        'Schlafsack und Isomatte',
        'Badesachen und Handtuch',
        'Regenjacke und feste Schuhe',
        'Krankenkassenkarte',
        'Unterschriebene Badeerlaubnis',
      ],
    },
  })
  for (const [name, description] of Object.entries(aufgaben)) {
    await prisma.unterveranstaltungDocument.updateMany({
      where: { name, description: null, unterveranstaltung: { gliederung } },
      data: { description },
    })
  }

  const herbstfahrt = await prisma.veranstaltung.findFirst({
    where: { name: `Herbstfahrt ${beginn.year()}`, unterveranstaltungen: { none: { gliederung } } },
  })
  if (herbstfahrt) {
    await prisma.unterveranstaltung.create({
      data: {
        veranstaltung: { connect: { id: herbstfahrt.id } },
        gliederung: { connect: gliederung },
        maxTeilnehmende: 30,
        teilnahmegebuehr: herbstfahrt.teilnahmegebuehr,
        veroeffentlicht: true,
        meldebeginn: herbstfahrt.meldebeginn,
        meldeschluss: herbstfahrt.meldeschluss,
        beschreibung: 'Fahrt der Gliederung Eckernförde',
        landingSettings: {
          create: {
            ...landingDefaults,
            heroTitle: 'Fünf Tage Herbst am Brahmsee',
            heroSubtitle: 'Drachen steigen lassen, kochen und am Kamin sitzen',
            eventDetailsTitle: 'Darum geht es',
            eventDetailsContent: '<p>In den Herbstferien wohnen wir im Waldheim und sind viel draußen.</p>',
            faqEmail: testLogins.gliederung.email,
          },
        },
      },
    })
  }
}

export default createTicketangaben
