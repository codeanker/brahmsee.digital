import { PrismaClient, type Prisma } from '@prisma/client'

import { getMahlzeiten } from '../../src/services/veranstaltung/mahlzeiten.js'

import { alsDatum, beginn, vergangenerName, veranstaltungsname } from './daten.js'
import type { Seeder } from './index.js'

const jahr = beginn.year()

/** Beginn in Wochen nach dem Landeskindertreffen, `offen` heißt: Anmeldung läuft schon */
const veranstaltungen: (Pick<Prisma.VeranstaltungCreateInput, 'art' | 'entwurf' | 'zielgruppe'> & {
  name: string
  woche: number
  tage: number
  plaetze: number
  /** In Euro */
  beitrag: number
  offen?: boolean
})[] = [
  {
    name: `Landesjugendtreffen ${jahr}`,
    art: 'JUGEND',
    zielgruppe: '14 bis 26 Jahre',
    woche: 6,
    tage: 4,
    plaetze: 250,
    beitrag: 75,
    offen: true,
  },
  {
    // Überschneidet sich mit dem Landesjugendtreffen, damit bei den Zelten ein Engpass entsteht
    name: `Sommerlager Nortorf ${jahr}`,
    art: 'KINDER_FAMILIEN',
    zielgruppe: '8 bis 14 Jahre',
    woche: 6,
    tage: 8,
    plaetze: 60,
    beitrag: 120,
    offen: true,
  },
  { name: 'Aufbauwochenende Brahmsee', art: 'CREW', woche: -4, tage: 3, plaetze: 30, beitrag: 0, offen: true },
  {
    name: 'Juleica-Lehrgang Modul 1',
    art: 'LEHRGANG',
    zielgruppe: 'ab 15 Jahren',
    woche: -8,
    tage: 3,
    plaetze: 20,
    beitrag: 40,
    offen: true,
  },
  { name: `Herbstfahrt ${jahr}`, art: 'KINDER_FAMILIEN', woche: 22, tage: 5, plaetze: 80, beitrag: 95 },
  { name: `Landesjugendtag ${jahr}`, art: 'VERBAND', woche: 28, tage: 1, plaetze: 120, beitrag: 0 },
  { name: `Landeskindertreffen ${jahr + 1}`, art: 'KINDER_FAMILIEN', entwurf: true, woche: 52, tage: 4, plaetze: 320, beitrag: 70 },
  { name: `Landesjugendtreffen ${jahr + 1}`, art: 'JUGEND', entwurf: true, woche: 58, tage: 4, plaetze: 250, beitrag: 75 },
]

const storno: Prisma.StornoStufeCreateWithoutVeranstaltungInput[] = [
  { tage: 31, wert: 0 },
  { tage: 15, wert: 10 },
  { tage: 8, wert: 50 },
  { tage: 1, wert: 80 },
]

const createWeitereVeranstaltungen: Seeder = async (prisma: PrismaClient) => {
  const haupt = await prisma.veranstaltung.findFirstOrThrow({
    where: { name: veranstaltungsname },
    include: { stornoStufen: true },
  })

  // Angaben, die es beim ersten Aufbau noch nicht gab. Eigene Änderungen bleiben stehen.
  await prisma.veranstaltung.updateMany({
    where: { name: { in: [veranstaltungsname, vergangenerName] }, art: 'SONSTIGE' },
    data: { art: 'KINDER_FAMILIEN' },
  })
  if (haupt.stornoStufen.length === 0 && haupt.stornoNachBeginn === 0) {
    await prisma.veranstaltung.update({
      where: { id: haupt.id },
      data: { stornoNachBeginn: 100, stornoStufen: { create: storno } },
    })
  }

  for (const { woche, tage, plaetze, beitrag, offen = false, ...angaben } of veranstaltungen) {
    if ((await prisma.veranstaltung.findFirst({ where: { name: angaben.name } })) !== null) continue

    const start = beginn.add(woche, 'week')
    const [von, bis] = [alsDatum(start), alsDatum(start.add(tage - 1, 'day'))]
    await prisma.veranstaltung.create({
      data: {
        ...angaben,
        beginn: von,
        ende: bis,
        meldebeginn: start.subtract(offen ? 8 : 3, 'month').toDate(),
        meldeschluss: start.subtract(4, 'week').endOf('day').toDate(),
        maxTeilnehmende: plaetze,
        teilnahmegebuehr: beitrag * 100,
        datenschutz: haupt.datenschutz,
        teilnahmeBedingungenPublic: haupt.teilnahmeBedingungenPublic,
        hostname: haupt.hostnameId ? { connect: { id: haupt.hostnameId } } : undefined,
        ort: haupt.ortId ? { connect: { id: haupt.ortId } } : undefined,
        mahlzeiten: { create: getMahlzeiten(von, bis, ['FRUEHSTUECK', 'MITTAGESSEN', 'ABENDESSEN']) },
        stornoNachBeginn: 100,
        stornoStufen: { create: storno },
      },
    })
  }
}

export default createWeitereVeranstaltungen
