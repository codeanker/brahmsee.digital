import type { PrismaClient, RaumArt } from '@prisma/client'

import { nachGeschlecht } from '../../src/util/gruppe.js'

import { edv, vergangenerName, veranstaltungsname } from './daten.js'
import type { Seeder } from './index.js'

type Raum = { name: string; plaetze: number; art: RaumArt; reserviertFuer?: string; bemerkung?: string }

const zimmer = (plaetze: number[], ab = 1): Raum[] => plaetze.map((n, i) => ({ name: `Zimmer ${ab + i}`, art: 'ZIMMER', plaetze: n }))

const haeuser: { name: string; raeume: Raum[] }[] = [
  { name: 'Haus am See', raeume: [...zimmer([4, 4, 4, 2, 1]), ...zimmer([6, 2, 3, 2, 2], 101)] },
  {
    name: 'Wälderhaus EG',
    raeume: zimmer([4, 1, 4, 4, 2, 4, 6]).map((raum, i) => (i === 0 ? { ...raum, bemerkung: 'Orga' } : raum)),
  },
  {
    name: 'Wälderhaus OG',
    raeume: zimmer([4, 4, 1, 4, 1, 4, 4, 4, 4, 4], 101).map((raum, i) => (i < 2 ? { ...raum, reserviertFuer: 'Sanität' } : raum)),
  },
  {
    name: 'Waldhütten',
    raeume: [
      ...Array.from({ length: 6 }, (_, i): Raum => ({ name: `Hütte ${i + 1}`, plaetze: 7, art: 'HUETTE' })),
      ...[7, 8].map((n): Raum => ({ name: `Hütte ${n}`, plaetze: 1, art: 'EINZELHUETTE' })),
    ],
  },
]

/** Zeltplätze mit den Besitzern und Typen der Zelte, die dort stehen */
const zeltplaetze: { name: string; zelte: [besitzer: string | null, typ: string][] }[] = [
  {
    name: 'Zeltplatz 1',
    zelte: [
      [edv.eckernfoerde, 'SG 20'],
      [edv.eckernfoerde, 'SG 20'],
      [null, 'SG 30'],
    ],
  },
  {
    name: 'Zeltplatz 2',
    zelte: [
      [edv.nortorf, 'SG 20'],
      [null, 'SG 30'],
      [null, 'SG 20'],
    ],
  },
]

type Zahlen = ReturnType<typeof nachGeschlecht>

/** Füllt die Räume der Reihe nach, zuerst mit den Mädchen, und belegt den letzten Raum notfalls doppelt */
function verteile({ weiblich, maennlich, divers }: Zahlen, raeume: { id: string; plaetze: number }[]) {
  const rest = { weiblich, maennlich, divers }
  return raeume.map(({ id, plaetze }, i) => {
    const belegung = { schlafraumId: id, weiblich: 0, maennlich: 0, divers: 0 }
    let frei = i === raeume.length - 1 ? Infinity : plaetze
    for (const art of ['weiblich', 'maennlich', 'divers'] as const) {
      belegung[art] = Math.min(frei, rest[art])
      rest[art] -= belegung[art]
      frei -= belegung[art]
    }
    return belegung
  })
}

/** Unterkünfte der nächsten und der vorigen Veranstaltung. Preetz ist noch nicht verteilt. */
const createUnterbringung: Seeder = async (prisma: PrismaClient) => {
  const createHaeuser = async (veranstaltungId: string) => {
    for (const [position, { name, raeume }] of haeuser.entries()) {
      await prisma.unterkunft.create({
        data: { name, position, veranstaltungId, raeume: { create: raeume.map((raum, i) => ({ ...raum, position: i })) } },
      })
    }
  }
  const vergangene = await prisma.veranstaltung.findFirst({
    where: { name: vergangenerName, unterkuenfte: { none: {} } },
  })
  if (vergangene) await createHaeuser(vergangene.id)

  const { id: veranstaltungId, _count } = await prisma.veranstaltung.findFirstOrThrow({
    where: { name: veranstaltungsname },
    select: { id: true, _count: { select: { unterkuenfte: true } } },
  })
  if (_count.unterkuenfte > 0) return
  await createHaeuser(veranstaltungId)

  let nummer = 1
  for (const [i, { name, zelte }] of zeltplaetze.entries()) {
    const unterkunft = await prisma.unterkunft.create({ data: { name, position: haeuser.length + i, veranstaltungId } })
    for (const [position, [besitzer, typ]] of zelte.entries()) {
      const bestand = await prisma.zeltbestand.findFirst({
        where: {
          zelttyp: { name: typ },
          einsaetze: { some: { veranstaltungId } },
          ...(besitzer ? { gliederung: { edv: besitzer } } : { gliederungId: null }),
        },
        select: { id: true, zelttyp: { select: { plaetze: true } } },
      })
      if (bestand === null) continue
      await prisma.schlafraum.create({
        data: {
          name: `Zelt ${nummer++}`,
          art: 'ZELT',
          plaetze: bestand.zelttyp.plaetze,
          position,
          unterkunftId: unterkunft.id,
          zeltbestandId: bestand.id,
        },
      })
    }
  }

  const wohin: Record<string, string> = {
    [edv.landesverband]: 'Wälderhaus EG',
    [edv.eckernfoerde]: 'Zeltplatz 1',
    [edv.nortorf]: 'Zeltplatz 2',
  }
  const gruppen = await prisma.unterveranstaltung.findMany({
    where: { veranstaltungId },
    select: {
      id: true,
      gliederung: { select: { edv: true } },
      Anmeldung: { where: { status: 'BESTAETIGT' }, select: { person: { select: { gender: true } } } },
    },
  })
  for (const { id, gliederung, Anmeldung } of gruppen) {
    const ziel = wohin[gliederung.edv]
    if (ziel === undefined) continue
    const raeume = await prisma.schlafraum.findMany({
      where: { unterkunft: { veranstaltungId, name: ziel } },
      orderBy: { position: 'asc' },
      select: { id: true, plaetze: true },
    })
    const belegungen = verteile(nachGeschlecht(Anmeldung.map(({ person }) => person.gender)), raeume)
    await prisma.belegung.createMany({
      data: belegungen
        .filter(({ weiblich, maennlich, divers }) => weiblich + maennlich + divers > 0)
        .map((belegung) => ({ ...belegung, unterveranstaltungId: id })),
    })
  }
}

export default createUnterbringung
