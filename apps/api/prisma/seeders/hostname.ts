import type { PrismaClient } from '@prisma/client'
import type { Seeder } from './index.js'
import logActivity from '../../src/util/activity.js'

const importHostnames: Seeder = async (prisma: PrismaClient) => {
  let neu = 0
  for (const hostname of ['brahmsee.digital', 'landes.digital']) {
    const vorhanden = await prisma.hostname.findFirst({ where: { hostname } })
    if (vorhanden !== null) continue
    await prisma.hostname.create({ data: { hostname } })
    neu++
  }
  if (neu === 0) return

  await logActivity({
    type: 'CREATE',
    subjectType: 'hostname',
    description: 'Adressen der Webseiten eingelesen',
  })
}

export { importHostnames }
