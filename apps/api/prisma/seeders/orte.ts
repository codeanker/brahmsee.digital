import type { PrismaClient } from '@prisma/client'

import type { Seeder } from './index.js'

const orte = [
  { name: 'Landesgeschäftsstelle', address: { street: 'Musterhafen', streetNumber: '5', zip: '24103', city: 'Kiel' } },
  { name: 'Schwimmhalle Eckernförde', address: { street: 'Musterstrand', streetNumber: '9', zip: '24340', city: 'Eckernförde' } },
]

/** Orte, die noch keine Veranstaltung verwendet und die sich deshalb löschen lassen */
const createOrte: Seeder = async function (prisma: PrismaClient) {
  for (const { name, address } of orte) {
    if ((await prisma.ort.findFirst({ where: { name } })) !== null) continue
    await prisma.ort.create({ data: { name, address: { create: { ...address, country: 'DE' } } } })
  }
}

export default createOrte
