import { PrismaClient } from '@prisma/client'

import { beginn, veranstaltungsname } from './daten.js'
import type { Seeder } from './index.js'

const programm = [
  { tag: 0, von: 17, bis: 18, name: 'Ankommen und Zelte beziehen', location: 'Zeltplatz', responsible: 'Crew' },
  {
    tag: 0,
    von: 20,
    bis: 22,
    name: 'Eröffnung am Lagerfeuer',
    location: 'Feuerstelle',
    responsible: 'Landesjugendvorstand',
  },
  { tag: 1, von: 10, bis: 12, name: 'Wasserspiele', location: 'Badestelle', responsible: 'Badeaufsicht' },
  {
    tag: 1,
    von: 14,
    bis: 17,
    name: 'Werkstätten',
    location: 'Waldheim',
    responsible: 'Crew',
    description: 'Knoten, Siebdruck und Holz',
  },
  { tag: 1, von: 21, bis: 23, name: 'Nachtwanderung', location: 'Treffpunkt Tor', responsible: 'Crew' },
  { tag: 2, von: 10, bis: 13, name: 'Geländespiel', location: 'Wald', responsible: 'Spieleteam' },
  { tag: 2, von: 15, bis: 17, name: 'Bootsfahrt', location: 'Steg', responsible: 'Badeaufsicht' },
  { tag: 2, von: 20, bis: 23, name: 'Bunter Abend', location: 'Große Wiese', responsible: 'Alle Gliederungen' },
  {
    tag: 3,
    von: 10,
    bis: 11,
    name: 'Abschluss und Abreise',
    location: 'Große Wiese',
    responsible: 'Landesjugendvorstand',
  },
]

const createProgramm: Seeder = async (prisma: PrismaClient) => {
  const { id, _count } = await prisma.veranstaltung.findFirstOrThrow({
    where: { name: veranstaltungsname },
    select: { id: true, _count: { select: { programmPunkte: true } } },
  })
  if (_count.programmPunkte > 0) return

  await prisma.programmPunkt.createMany({
    data: programm.map(({ tag, von, bis, ...punkt }) => ({
      ...punkt,
      veranstaltungId: id,
      startingAt: beginn.add(tag, 'day').hour(von).toDate(),
      endingAt: beginn.add(tag, 'day').hour(bis).toDate(),
    })),
  })
}

export default createProgramm
