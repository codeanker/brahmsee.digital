import { PrismaClient } from '@prisma/client'
import dayjs from 'dayjs'

import { logger } from '../../src/logger.js'
import { isProduction } from '../../src/util/is-production.js'

import createAccount from './account.js'
import createAnmeldung from './anmeldungen.js'
import createAnwesenheit from './anwesenheit.js'
import createCrew from './crew.js'
import createDoppeltePerson from './doppeltePerson.js'
import importGliederungen from './gliederungen.js'
import createEmails from './emails.js'
import createFinanzen from './finanzen.js'
import createFotos from './fotos.js'
import createUnterbringung from './unterbringung.js'
import createVerpflegung from './verpflegung.js'
import createTshirts from './tshirts.js'
import createZelte from './zelte.js'
import createSuchindex from './suche.js'
import createOrte from './orte.js'
import createVeranstaltung from './veranstaltung.js'
import createWeitereVeranstaltungen from './weitereVeranstaltungen.js'
import createProgramm from './programm.js'
import createReisekosten from './reisekosten.js'
import createRollen from './rollen.js'
import createTicketangaben from './ticketangaben.js'
import importKreditinstitute from './kreditinstitute.js'
import { importHostnames } from './hostname.js'

export type Seeder = (prisma: PrismaClient) => Promise<void>

const seeders: Seeder[] = (() => {
  // in produktion nur Gliederungen importieren
  if (isProduction() || process.env.DISABLE_SEEDER === '1') {
    logger.info('running production seeders')
    return [importHostnames, importGliederungen, importKreditinstitute]
  }

  logger.info('running development seeders')

  return [
    importHostnames,
    importGliederungen,
    importKreditinstitute,
    createAccount,
    createVeranstaltung,
    createAnmeldung,
    createAnwesenheit,
    createProgramm,
    createWeitereVeranstaltungen,
    createZelte,
    createUnterbringung,
    createVerpflegung,
    createCrew,
    createTshirts,
    createRollen,
    createTicketangaben,
    createDoppeltePerson,
    createOrte,
    createFotos,
    createFinanzen,
    createReisekosten,
    createEmails,
    createSuchindex,
  ]
})()

const prisma = new PrismaClient()

await prisma.$connect()

try {
  for (const seeder of seeders) {
    const start = dayjs()
    await seeder(prisma)
    const end = dayjs()
    logger.info(`seeder "${seeder.name}" took ${end.diff(start, 'seconds', true)}s`)
  }
} catch (e) {
  console.error(e)
  process.exit(1)
}

await prisma.$disconnect()
