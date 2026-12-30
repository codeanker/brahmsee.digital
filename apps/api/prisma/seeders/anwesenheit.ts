import type { PrismaClient } from '@prisma/client'

import { beginn, testLogins, veranstaltungsname } from './daten.js'
import type { Seeder } from './index.js'

/** Gut die Hälfte der Bestätigten ist schon abgehakt, einzelne kommen später */
const createAnwesenheit: Seeder = async function createAnwesenheit(prisma: PrismaClient) {
  const anmeldungen = await prisma.anmeldung.findMany({
    where: { status: 'BESTAETIGT', unterveranstaltung: { veranstaltung: { name: veranstaltungsname } } },
    orderBy: { id: 'asc' },
    select: { id: true, anwesenheit: { select: { anmeldungId: true } } },
  })
  if (anmeldungen.some(({ anwesenheit }) => anwesenheit !== null)) return

  const admin = await prisma.account.findUniqueOrThrow({ where: { email: testLogins.admin.email } })
  await prisma.anwesenheit.createMany({
    data: anmeldungen.map(({ id: anmeldungId }, i) => {
      if (i % 9 === 4) return { anmeldungId, kommtGegen: i % 2 === 0 ? '18:00' : '19:30' }
      if (i % 9 > 4) return { anmeldungId }
      return { anmeldungId, daSeit: beginn.hour(16).minute(40 + (i % 17)).toDate(), abgehaktVonId: admin.id }
    }),
  })
}

export default createAnwesenheit
