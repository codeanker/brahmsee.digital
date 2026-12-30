import { fakerDE as faker } from '@faker-js/faker'
import { AnmeldungStatus, PrismaClient, type Essgewohnheit, type Prisma } from '@prisma/client'
import { randomUUID } from 'node:crypto'

import logActivity from '../../src/util/activity.js'

import { dayjs } from '@codeanker/helpers'
import { beginn, edv, ende, testLogins, veranstaltungsname, alsDatum } from './daten.js'
import type { Seeder } from './index.js'

const anzahl: Record<string, number> = {
  [edv.eckernfoerde]: 45,
  [edv.nortorf]: 28,
  [edv.preetz]: 14,
  [edv.landesverband]: 22,
}

const status = () =>
  faker.helpers.weightedArrayElement<AnmeldungStatus>([
    { value: 'BESTAETIGT', weight: 75 },
    { value: 'OFFEN', weight: 17 },
    { value: 'STORNIERT', weight: 5 },
    { value: 'ABGELEHNT', weight: 3 },
  ])

const essgewohnheit = () =>
  faker.helpers.weightedArrayElement<Essgewohnheit>([
    { value: 'OMNIVOR', weight: 75 },
    { value: 'VEGETARISCH', weight: 20 },
    { value: 'VEGAN', weight: 5 },
  ])

/** Nur Adressen auf example.org, damit nie eine echte Person gemeint ist */
const adresse = (firstname: string, lastname: string) =>
  `${faker.helpers.slugify(`${firstname}.${lastname}`).toLowerCase()}.${faker.string.alphanumeric(4).toLowerCase()}@example.org`

const telefon = () => `0151 ${faker.string.numeric('0000####')}`

function zusatzangabe({ type, options, name }: { type: string; options: string[]; name: string }) {
  if (options.length > 0) return faker.helpers.arrayElement(options)
  if (type === 'BASIC_SWITCH') return faker.datatype.boolean(0.8)
  if (name === 'Zeltwunsch' && faker.datatype.boolean(0.4)) return `mit ${faker.person.firstName()}`
  return undefined
}

/** Person mit zufälligen Angaben und den Kontakten, die sie im Notfall braucht */
function personMit({
  firstname,
  lastname,
  alter,
  kontakt,
  gliederungId,
}: {
  firstname: string
  lastname: string
  alter: { min: number; max: number }
  kontakt: { firstname: string; telefon: string; email: string }
  gliederungId: string
}): Prisma.PersonCreateInput {
  return {
    firstname,
    lastname,
    birthday: alsDatum(dayjs(faker.date.birthdate({ ...alter, mode: 'age' }))),
    gender: faker.helpers.arrayElement(['MALE', 'FEMALE', 'UNSPECIFIED']),
    email: kontakt.email,
    telefon: kontakt.telefon,
    essgewohnheit: essgewohnheit(),
    nahrungsmittelIntoleranzen: faker.datatype.boolean(0.15)
      ? [faker.helpers.arrayElement(['GLUTEN', 'LAKTOSE', 'FRUCTOSE'] as const)]
      : [],
    gliederung: { connect: { id: gliederungId } },
    address: {
      create: {
        street: faker.location.street(),
        streetNumber: faker.location.buildingNumber(),
        zip: `24${faker.string.numeric(3)}`,
        city: faker.location.city(),
        country: 'DE',
      },
    },
    notfallkontakte: {
      create: [
        { firstname: kontakt.firstname, lastname, telefon: kontakt.telefon, istErziehungsberechtigt: true },
        ...(faker.datatype.boolean() ? [{ firstname: faker.person.firstName(), lastname, telefon: telefon() }] : []),
      ],
    },
  }
}

const crewAlter = { min: 16, max: 45 }

/** Jemand aus der Crew mit eigenen Kontaktdaten */
export function crewPerson(gliederungId: string) {
  const [firstname, lastname] = [faker.person.firstName(), faker.person.lastName()]
  const kontakt = { firstname: faker.person.firstName(), telefon: telefon(), email: adresse(firstname, lastname) }
  return personMit({ firstname, lastname, alter: crewAlter, kontakt, gliederungId })
}

/** Teilnehmendes Kind mit den Kontaktdaten eines Elternteils */
export function kindPerson(gliederungId: string) {
  const [firstname, lastname] = [faker.person.firstName(), faker.person.lastName()]
  const kontakt = { firstname: faker.person.firstName(), telefon: telefon(), email: adresse(firstname, lastname) }
  return personMit({ firstname, lastname, alter: { min: 6, max: 13 }, kontakt, gliederungId })
}

const createAnmeldung: Seeder = async function (prisma: PrismaClient) {
  // Gleiche Personen bei jedem Aufbau
  faker.seed(2027)

  const veranstaltung = await prisma.veranstaltung.findFirstOrThrow({
    where: { name: veranstaltungsname },
    select: {
      mahlzeiten: { select: { id: true } },
      customFields: true,
      unterveranstaltungen: {
        orderBy: { id: 'asc' },
        select: {
          id: true,
          type: true,
          gliederungId: true,
          customFields: true,
          gliederung: { select: { edv: true } },
          _count: { select: { Anmeldung: true } },
        },
      },
    },
  })
  const eltern = await prisma.account.findUniqueOrThrow({ where: { email: testLogins.teilnehmer.email } })
  const naechte = Array.from({ length: ende.diff(beginn, 'day') }, (_, i) => alsDatum(beginn.add(i, 'day')))

  for (const { id, type, gliederungId, gliederung, customFields, _count } of veranstaltung.unterveranstaltungen) {
    if (_count.Anmeldung > 0) continue

    for (let i = 0; i < (anzahl[gliederung.edv] ?? 0); i++) {
      // Zwei Kinder gehören zum Account der Testfamilie, bei ihnen ist auch das Foto offen
      const testfamilie = gliederung.edv === edv.eckernfoerde && i < 2
      const firstname = testfamilie ? ['Mila', 'Jonte'][i]! : faker.person.firstName()
      const lastname = testfamilie ? 'Petersen' : faker.person.lastName()
      const alter = type === 'CREW' ? crewAlter : { min: 6, max: 13 }
      const kontakt = testfamilie
        ? { firstname: 'Jana', telefon: '0151 00000000', email: testLogins.teilnehmer.email }
        : { firstname: faker.person.firstName(), telefon: telefon(), email: adresse(firstname, lastname) }
      const person = personMit({ firstname, lastname, alter, kontakt, gliederungId })

      const angaben = [...veranstaltung.customFields, ...customFields].flatMap((feld) => {
        const value = zusatzangabe(feld)
        return value === undefined ? [] : [{ value, fieldId: feld.id }]
      })

      const anmeldung = await prisma.anmeldung.create({
        data: {
          unterveranstaltung: { connect: { id } },
          person: { create: person },
          account: testfamilie ? { connect: { id: eltern.id } } : undefined,
          status: testfamilie ? (['OFFEN', 'BESTAETIGT'] as const)[i]! : status(),
          createdAt: faker.date.recent({ days: 25 }),
          accessToken: randomUUID(),
          comment:
            testfamilie && i === 0
              ? `${firstname} kommt am Freitag erst gegen 18 Uhr an.`
              : faker.datatype.boolean(0.1)
                ? 'Möchte gern mit den Geschwistern in ein Zelt.'
                : undefined,
          mahlzeiten: { connect: veranstaltung.mahlzeiten },
          uebernachtungsTage: naechte,
          customFieldValues: { create: angaben },
        },
        select: { id: true, createdAt: true },
      })
      await logActivity({
        type: 'CREATE',
        subjectType: 'anmeldung',
        subjectId: anmeldung.id,
        description: 'Anmeldung eingegangen',
      })
    }
  }
}

export default createAnmeldung
