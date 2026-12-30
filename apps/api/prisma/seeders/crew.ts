import { fakerDE as faker } from '@faker-js/faker'
import type { MahlzeitType, Prisma, PrismaClient } from '@prisma/client'
import { randomUUID } from 'node:crypto'

import { naechteVon, vorbelegteMahlzeiten } from '../../src/services/crew/aufenthalt.js'
import { getMahlzeitenMitAufbau } from '../../src/services/veranstaltung/mahlzeiten.js'

import { crewPerson } from './anmeldungen.js'
import { alsDatum, beginn, edv, veranstaltungsname } from './daten.js'
import type { Seeder } from './index.js'

const haus = 'Wälderhaus EG'

const aufgaben = [
  { name: 'ORGA', beschreibung: 'Organisation' },
  { name: 'JuKi', beschreibung: 'Bastelprogramm' },
  { name: 'SAN', beschreibung: 'Sanitätsdienst' },
  { name: '50plus', beschreibung: 'Unterstützung' },
]

/** An- und Abreise in Tagen nach dem Beginn, dazu das Zimmer. In Zimmer 7 fehlt eine Nacht lang ein Bett. */
const plan: Record<string, [von: number, bis: number, zimmer: number | null][]> = {
  ORGA: [
    [-2, 3, 1],
    [-1, 3, 1],
    [-1, 3, 1],
    [-2, 1, 1],
    [1, 3, 1],
    [-1, 3, 2],
    [-1, 3, 5],
    [-2, 3, 6],
    [-2, 3, 6],
    [-1, 3, 6],
    [-2, 0, 6],
    [0, 3, 6],
    [-1, 3, 7],
    [-1, 3, 7],
    [1, 2, 7],
    [-2, -1, null],
  ],
  JuKi: [
    [0, 3, 3],
    [0, 3, 3],
    [0, 3, 3],
    [0, 3, 3],
    [0, 3, 7],
  ],
  SAN: [
    [0, 3, 4],
    [0, 1, 4],
    [1, 3, 4],
    [0, 3, 5],
    [0, 3, 7],
  ],
  '50plus': [
    [0, 2, 4],
    [0, 2, 4],
    [0, 2, 7],
    [0, 2, 7],
  ],
}
const eintraege = Object.entries(plan).flatMap(([aufgabe, zeiten]) =>
  zeiten.map(([von, bis, zimmer]) => ({ aufgabe, von, bis, zimmer }))
)

/** Mahlzeiten, die anders sind als vorbelegt, nach der Nummer der Person */
const vonHand: Record<number, { type: MahlzeitType; tag: number }> = {
  3: { type: 'MITTAGESSEN', tag: 1 },
  4: { type: 'MITTAGESSEN', tag: 1 },
  14: { type: 'MITTAGESSEN', tag: 1 },
  15: { type: 'MITTAGESSEN', tag: -1 },
  26: { type: 'FRUEHSTUECK', tag: 1 },
  27: { type: 'FRUEHSTUECK', tag: 1 },
}

const imTag = (abstand: number) => alsDatum(beginn.add(abstand, 'day'))
const beide: Prisma.CustomFieldCreatepositionsInput['set'] = ['PUBLIC_ANMELDUNG', 'INTERN_ANMELDUNG']

const felder = [
  {
    name: 'Wunsch für den Einsatz',
    type: 'BASIC_SELECT',
    required: true,
    options: ['CREW, überall', 'Programm', 'Küche', 'Technik und Aufbau', 'Sanitätsdienst'],
    crewSpalte: false,
  },
  {
    name: 'Führerscheinklasse',
    description: 'BE brauchst du für Fahrten mit Anhänger.',
    type: 'BASIC_SELECT',
    required: true,
    options: ['Keine', 'B', 'BE', 'C1', 'C1E'],
  },
  { name: 'Einweisung für LV-Fahrzeuge', type: 'BASIC_MULTI_SELECT', options: ['VW T5', 'VW T6', 'Sprinter'] },
  { name: 'Sanitätsausbildung', type: 'BASIC_SELECT', options: ['Keine', 'Erste Hilfe', 'San A', 'San B', 'San C'] },
  { name: 'JuLeiCa gültig bis', description: 'Leer lassen, wenn du keine hast.', type: 'BASIC_DATE' },
  { name: 'Rettungsschwimmabzeichen', type: 'BASIC_SELECT', options: ['Keins', 'Bronze', 'Silber', 'Gold'] },
] as const

/** Antworten der Person mit dieser Nummer, in der Reihenfolge der Felder */
const antworten = (i: number, aufgabe: string): (string | string[] | undefined)[] => {
  const klasse = ['B', 'BE', 'BE', 'Keine', 'B', 'C1E', 'BE'][i % 7]!
  return [
    aufgabe === 'SAN' ? 'Sanitätsdienst' : ['CREW, überall', 'Programm', 'Technik und Aufbau'][i % 3],
    klasse,
    klasse === 'BE' ? (i % 4 === 1 ? ['VW T5'] : ['VW T5', 'VW T6']) : undefined,
    aufgabe === 'SAN' ? ['San A', 'San B'][i % 2] : ['Erste Hilfe', undefined, 'Erste Hilfe'][i % 3],
    [undefined, `${beginn.year()}-12-31`, undefined, undefined, `${beginn.year() - 1}-06-30`][i % 5],
    ['Silber', undefined, undefined, 'Bronze'][i % 4],
  ]
}

/** Zeiträume, Zimmer, Mahlzeiten und Angaben der Crew. Fehlende Personen kommen bestätigt dazu. */
const createCrew: Seeder = async (prisma: PrismaClient) => {
  faker.seed(2028)
  const veranstaltung = await prisma.veranstaltung.findFirstOrThrow({
    where: { name: veranstaltungsname },
    include: { crewAufgaben: true, mahlzeiten: true },
  })
  const crew = await prisma.unterveranstaltung.findFirst({
    where: { veranstaltungId: veranstaltung.id, type: 'CREW', gliederung: { edv: edv.landesverband } },
    select: { id: true, gliederungId: true },
  })
  if (crew === null || veranstaltung.crewAufgaben.length > 0) return

  const aufbauBeginn = imTag(-2)
  const typen = [...new Set(veranstaltung.mahlzeiten.map(({ type }) => type))]
  await prisma.veranstaltung.update({
    where: { id: veranstaltung.id },
    data: {
      aufbauBeginn,
      crewAufgaben: { create: aufgaben.map((aufgabe, position) => ({ ...aufgabe, position })) },
      mahlzeiten: {
        create: getMahlzeitenMitAufbau({ beginn: veranstaltung.beginn, ende: veranstaltung.ende, aufbauBeginn }, typen).filter(
          ({ nurCrew }) => nurCrew
        ),
      },
    },
  })
  await prisma.unterveranstaltung.update({
    where: { id: crew.id },
    data: {
      customFields: { create: felder.map((feld, i) => ({ crewSpalte: true, ...feld, options: [...('options' in feld ? feld.options : [])], positions: beide, order: 10 + i })) },
    },
  })

  const [mahlzeiten, angelegt, angelegteFelder, zimmer] = await Promise.all([
    prisma.mahlzeit.findMany({ where: { veranstaltungId: veranstaltung.id } }),
    prisma.crewAufgabe.findMany({ where: { veranstaltungId: veranstaltung.id } }),
    prisma.customField.findMany({ where: { unterveranstaltungId: crew.id } }),
    prisma.schlafraum.findMany({
      where: { unterkunft: { veranstaltungId: veranstaltung.id, name: haus } },
      include: { belegungen: { select: { unterveranstaltungId: true } } },
    }),
  ])
  const feldIds = felder.map(({ name }) => angelegteFelder.find((feld) => feld.name === name)!.id)

  // Die Crew bekommt das ganze Haus. Was schon verteilt ist, bleibt stehen.
  await prisma.belegung.createMany({
    data: zimmer
      .filter(({ belegungen }) => belegungen.length === 0)
      .map(({ id, plaetze }) => ({ schlafraumId: id, unterveranstaltungId: crew.id, weiblich: plaetze })),
  })

  const vorhanden = await prisma.anmeldung.findMany({
    where: { unterveranstaltungId: crew.id, status: 'BESTAETIGT' },
    orderBy: { id: 'asc' },
    select: { id: true },
  })
  while (vorhanden.length < eintraege.length) {
    vorhanden.push(
      await prisma.anmeldung.create({
        data: {
          unterveranstaltung: { connect: { id: crew.id } },
          person: { create: crewPerson(crew.gliederungId) },
          status: 'BESTAETIGT',
          createdAt: faker.date.recent({ days: 25 }),
          accessToken: randomUUID(),
        },
        select: { id: true },
      })
    )
  }

  for (const [i, { aufgabe, von, bis, zimmer: nummer }] of eintraege.entries()) {
    const [anreise, abreise] = [imTag(von), imTag(bis)]
    const naechte = naechteVon(anreise, abreise)
    const isst = new Set(vorbelegteMahlzeiten(mahlzeiten, { anreise, abreise, naechte }))
    const anders = vonHand[i]
    const geaendert = anders && mahlzeiten.find((m) => m.type === anders.type && m.date.getTime() === imTag(anders.tag).getTime())
    if (geaendert && !isst.delete(geaendert.id)) isst.add(geaendert.id)

    const { id } = vorhanden[i]!
    await prisma.anmeldung.update({
      where: { id },
      data: {
        anreise,
        abreise,
        ankunft: i % 3 === 0 ? '18:00' : undefined,
        unterkunftWunsch: i === 4 ? 'Gern mit den anderen aus Eckernförde in ein Zimmer.' : undefined,
        uebernachtungsTage: naechte,
        mahlzeiten: { set: [...isst].map((mahlzeitId) => ({ id: mahlzeitId })) },
        crewAufgabeId: angelegt.find(({ name }) => name === aufgabe)?.id,
        schlafraumId: zimmer.find(({ name }) => name === `Zimmer ${nummer}`)?.id ?? null,
      },
    })
    await prisma.customFieldValue.createMany({
      data: antworten(i, aufgabe).flatMap((value, n) =>
        value === undefined ? [] : [{ value, fieldId: feldIds[n]!, anmeldungId: id }]
      ),
    })
  }
}

export default createCrew
