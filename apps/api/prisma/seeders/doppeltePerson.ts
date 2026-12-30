import type { PrismaClient } from '@prisma/client'

import { edv, testLogins, vergangenerName } from './daten.js'
import type { Seeder } from './index.js'

/** Mila Petersen ist im Vorjahr ein zweites Mal angelegt worden, daran lässt sich das Zusammenführen ausprobieren */
const createDoppeltePerson: Seeder = async function (prisma: PrismaClient) {
  const doppelt = { firstname: 'Mila', lastname: 'Petersen', birthday: null }
  // Nach dem Zusammenführen soll sie nicht wiederkommen, ihre Anmeldung aus dem Vorjahr bleibt dabei erhalten
  const vorhanden = await prisma.anmeldung.count({
    where: {
      person: { firstname: doppelt.firstname, lastname: doppelt.lastname },
      unterveranstaltung: { veranstaltung: { name: vergangenerName } },
    },
  })
  const veranstaltung = await prisma.veranstaltung.findFirst({
    where: { name: vergangenerName },
    select: { id: true, meldebeginn: true, meldeschluss: true, teilnahmegebuehr: true },
  })
  if (vorhanden > 0 || veranstaltung === null) return

  const { id: gliederungId } = await prisma.gliederung.findUniqueOrThrow({ where: { edv: edv.eckernfoerde } })
  const eltern = await prisma.account.findUniqueOrThrow({ where: { email: testLogins.teilnehmer.email } })
  const jonte = await prisma.person.findFirst({
    where: { firstname: 'Jonte', lastname: 'Petersen', gliederungId },
    select: { id: true },
  })
  await prisma.unterveranstaltung.create({
    data: {
      veranstaltung: { connect: { id: veranstaltung.id } },
      gliederung: { connect: { id: gliederungId } },
      beschreibung: 'Mit Eckernförde an den Brahmsee',
      maxTeilnehmende: 50,
      teilnahmegebuehr: veranstaltung.teilnahmegebuehr,
      meldebeginn: veranstaltung.meldebeginn,
      meldeschluss: veranstaltung.meldeschluss,
      Anmeldung: {
        create: [
          {
            status: 'BESTAETIGT',
            person: {
              create: { ...doppelt, email: testLogins.teilnehmer.email, telefon: '0151 00000000', gliederung: { connect: { id: gliederungId } } },
            },
          },
          ...(jonte ? [{ status: 'BESTAETIGT' as const, person: { connect: jonte }, account: { connect: { id: eltern.id } } }] : []),
        ],
      },
    },
  })
}

export default createDoppeltePerson
