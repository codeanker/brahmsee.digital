import type { PrismaClient } from '@prisma/client'

import { beginn, edv, veranstaltungsname } from './daten.js'
import type { Seeder } from './index.js'

const typen = [
  { name: 'SG 20', plaetze: 10, flaeche: 23.7, gewicht: 71 },
  { name: 'SG 30', plaetze: 15, flaeche: 33.8, gewicht: 90 },
  { name: 'SG 40', plaetze: 20, flaeche: 45, gewicht: 112 },
  { name: '405 DV', plaetze: 13, flaeche: 32, gewicht: 83 },
]

const jahr = beginn.year()
const treffen = veranstaltungsname
const jugendtreffen = `Landesjugendtreffen ${jahr}`
const sommerlager = `Sommerlager Nortorf ${jahr}`

/** Bestand je Besitzer, dazu wie viele Zelte davon welche Veranstaltung braucht */
const bestaende: {
  besitzer: string | null
  typ: string
  anzahl: number
  lagerort?: string
  ansprechperson?: string
  mangel?: string
  einsaetze?: Record<string, number>
}[] = [
  { besitzer: null, typ: 'SG 20', anzahl: 3, einsaetze: { [treffen]: 1, [jugendtreffen]: 3 } },
  { besitzer: null, typ: 'SG 30', anzahl: 7, einsaetze: { [treffen]: 2, [jugendtreffen]: 6 } },
  { besitzer: null, typ: 'SG 40', anzahl: 2, einsaetze: { [jugendtreffen]: 2 } },
  { besitzer: null, typ: '405 DV', anzahl: 4, einsaetze: { [jugendtreffen]: 4 } },
  { besitzer: edv.eckernfoerde, typ: 'SG 20', anzahl: 2, einsaetze: { [treffen]: 2, [jugendtreffen]: 2 } },
  { besitzer: edv.husum, typ: 'SG 20', anzahl: 2, einsaetze: { [jugendtreffen]: 2 } },
  { besitzer: edv.nortorf, typ: 'SG 20', anzahl: 4, einsaetze: { [treffen]: 1, [sommerlager]: 4, [jugendtreffen]: 1 } },
  { besitzer: edv.nortorf, typ: 'SG 30', anzahl: 1, einsaetze: { [sommerlager]: 1 } },
  { besitzer: edv.preetz, typ: 'SG 30', anzahl: 1, mangel: 'Stange gebrochen' },
]

const lager: Record<string, { lagerort: string; ansprechperson: string }> = {
  [edv.eckernfoerde]: { lagerort: 'Wache Eckernförde, Bootshalle', ansprechperson: 'Wiebke Struve' },
  [edv.husum]: { lagerort: 'Vereinsheim Husum', ansprechperson: 'Hauke Thomsen' },
  [edv.nortorf]: { lagerort: 'Garage am Freibad Nortorf', ansprechperson: 'Inken Voss' },
  [edv.preetz]: { lagerort: 'Wache Preetz, Dachboden', ansprechperson: 'Momme Asmussen' },
}

/** Zeltbestand und Einsätze. Zwei Veranstaltungen überschneiden sich und brauchen zusammen zu viele SG 20. */
const createZelte: Seeder = async (prisma: PrismaClient) => {
  if ((await prisma.zeltbestand.count()) > 0) return

  const typIds = new Map<string, string>()
  for (const typ of typen) {
    const { id } = await prisma.zelttyp.upsert({ where: { name: typ.name }, create: typ, update: {} })
    typIds.set(typ.name, id)
  }
  const veranstaltungen = await prisma.veranstaltung.findMany({
    where: { name: { in: [treffen, jugendtreffen, sommerlager] } },
    select: { id: true, name: true },
  })
  for (const { besitzer, typ, anzahl, mangel, einsaetze = {} } of bestaende) {
    await prisma.zeltbestand.create({
      data: {
        anzahl,
        mangel,
        zustand: mangel ? 'DEFEKT' : 'EINSATZBEREIT',
        baujahr: 2014,
        ...(besitzer ? lager[besitzer] : { lagerort: 'Materiallager am Brahmsee', ansprechperson: 'Bente Lorenzen' }),
        zelttyp: { connect: { id: typIds.get(typ)! } },
        gliederung: besitzer ? { connect: { edv: besitzer } } : undefined,
        einsaetze: {
          create: veranstaltungen.flatMap(({ id, name }) =>
            einsaetze[name] ? [{ veranstaltungId: id, anzahl: einsaetze[name] }] : []
          ),
        },
      },
    })
  }
}

export default createZelte
