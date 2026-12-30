import { PrismaClient } from '@prisma/client'
import dayjs from 'dayjs'

import { alsDatum, beginn, ende, vergangenerBeginn, vergangenerName, veranstaltungsname } from './daten.js'
import type { Seeder } from './index.js'

/** Rolle, Person, Veranstaltung und Zeitraum. Ohne Veranstaltung gilt die Rolle für alle. */
const vergaben: { email: string; rolle: string; veranstaltung?: string; von?: dayjs.Dayjs; bis?: dayjs.Dayjs }[] = [
  { email: 'admin', rolle: 'Veranstaltungsleitung', veranstaltung: veranstaltungsname },
  { email: 'hinnerk.paulsen', rolle: 'Anmeldebüro', veranstaltung: veranstaltungsname, bis: ende.add(6, 'week') },
  { email: 'ole.brodersen', rolle: 'Finanzen', veranstaltung: veranstaltungsname, bis: ende.add(6, 'week') },
  { email: 'meike.andresen', rolle: 'Küche' },
  { email: 'lasse.wulf', rolle: 'Sanitätsdienst', veranstaltung: veranstaltungsname, bis: ende.add(1, 'week') },
  { email: 'hauke.lorenzen', rolle: 'Kiosk', veranstaltung: veranstaltungsname, von: beginn, bis: ende },
  // Aus dem Vorjahr, damit sich ein Team übernehmen lässt
  {
    email: 'lasse.wulf',
    rolle: 'Vor Ort',
    veranstaltung: vergangenerName,
    von: vergangenerBeginn,
    bis: vergangenerBeginn.add(3, 'day'),
  },
  { email: 'hinnerk.paulsen', rolle: 'Vor Ort', veranstaltung: vergangenerName },
]

const createRollen: Seeder = async (prisma: PrismaClient) => {
  for (const { email, rolle, veranstaltung: name, von, bis } of vergaben) {
    const [account, { id: rolleId }, veranstaltung] = await Promise.all([
      prisma.account.findUnique({ where: { email: `${email}@example.org` }, select: { id: true } }),
      prisma.rolle.findUniqueOrThrow({ where: { name: rolle }, select: { id: true } }),
      name ? prisma.veranstaltung.findFirst({ where: { name }, select: { id: true } }) : null,
    ])
    if (account === null || (name && veranstaltung === null)) continue

    const ziel = { accountId: account.id, rolleId, veranstaltungId: veranstaltung?.id ?? null }
    if ((await prisma.rollenvergabe.count({ where: ziel })) > 0) continue
    await prisma.rollenvergabe.create({ data: { ...ziel, von: von && alsDatum(von), bis: bis && alsDatum(bis) } })
    // Mit einer Rolle in der Verwaltung gilt auch deren Login
    await prisma.account.update({ where: { id: account.id }, data: { zugang: 'VERWALTUNG' } })
  }
}

export default createRollen
