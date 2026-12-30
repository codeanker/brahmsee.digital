import type { PrismaClient } from '@prisma/client'
import type { Seeder } from './index.js'
import logActivity from '../../src/util/activity.js'

const importHostnames: Seeder = async (prisma: PrismaClient) => {
  for (const hostname of ['brahmsee.digital', 'landes.digital']) {
    const vorhanden = await prisma.hostname.findFirst({ where: { hostname } })
    if (vorhanden === null) await prisma.hostname.create({ data: { hostname } })
  }

  await logActivity({
    type: 'CREATE',
    subjectType: 'hostname',
    description: 'hostname list created via db seeder',
  })
}

export { importHostnames }
