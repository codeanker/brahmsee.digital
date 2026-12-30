import { beforeEach, describe, expect, it, vi } from 'vitest'

import prisma from '../../prisma.js'
import {
  callerFor,
  createAnmeldung,
  createUnterveranstaltung,
  createWorld,
  day,
  type World,
} from '../../test/fixtures.js'
import { sendMail } from '../../util/mail.js'

type Caller = Awaited<ReturnType<typeof callerFor>>

let world: World
let admin: Caller
let leitung: Caller
let veranstaltungId: string
let ausschreibungId: string
let anmeldungId: string
let beginn: Date

const tag = (abstand: number) => new Date(beginn.getTime() + abstand * day)
const zeitraum = (von: number, bis: number) => ({
  anreise: tag(von),
  abreise: tag(bis),
  naechte: Array.from({ length: bis - von }, (_, i) => tag(von + i)),
})
const mahlzeitenVon = async (id: string) => {
  const { mahlzeiten } = await prisma.anmeldung.findUniqueOrThrow({
    where: { id },
    select: { mahlzeiten: { select: { type: true, date: true } } },
  })
  return mahlzeiten.map(({ type, date }) => `${(date.getTime() - beginn.getTime()) / day} ${type}`).sort()
}

beforeEach(async () => {
  vi.mocked(sendMail).mockClear()
  world = await createWorld()
  veranstaltungId = world.veranstaltung.id
  admin = await callerFor(world.admin)
  leitung = await callerFor(world.eigene.leitung)
  ;({ beginn } = await prisma.veranstaltung.findUniqueOrThrow({ where: { id: veranstaltungId } }))
  await prisma.anmeldung.updateMany({ where: { unterveranstaltung: { veranstaltungId } }, data: { status: 'BESTAETIGT' } })
  await admin.veranstaltung.verwaltungPatch({ id: veranstaltungId, data: { aufbauBeginn: tag(-2) }, mahlzeiten: ['MITTAGESSEN', 'ABENDESSEN', 'FRUEHSTUECK'] })
  const crew = await createUnterveranstaltung(veranstaltungId, world.eigene.gliederungId, { type: 'CREW' })
  ausschreibungId = crew.id
  const anmeldung = await createAnmeldung(crew.id, world.eigene.gliederungId)
  anmeldungId = anmeldung.id
  await prisma.anmeldung.update({ where: { id: anmeldungId }, data: { status: 'BESTAETIGT' } })
})

const verboten = { code: 'FORBIDDEN' }
const ungueltig = { code: 'BAD_REQUEST' }

async function createZimmer(plaetze: number, gruppeId = ausschreibungId) {
  return prisma.schlafraum.create({
    data: {
      name: 'Zimmer 1',
      art: 'ZIMMER',
      plaetze,
      unterkunft: { create: { name: 'Haus', veranstaltungId } },
      belegungen: { create: { unterveranstaltungId: gruppeId, weiblich: 1 } },
    },
  })
}

describe('Aufbau', () => {
  it('legt zusätzliche Mahlzeiten nur für die Crew an', async () => {
    const { mahlzeiten } = await prisma.veranstaltung.findUniqueOrThrow({
      where: { id: veranstaltungId },
      select: { mahlzeiten: { where: { nurCrew: true }, include: { _count: { select: { anmeldung: true } } } } },
    })
    // Zwei Tage Aufbau: Abendessen, ein voller Tag, dazu Frühstück und Mittagessen vor der Anreise der Gliederungen
    expect(mahlzeiten).toHaveLength(6)
    expect(mahlzeiten.every(({ _count }) => _count.anmeldung === 0)).toBe(true)
    expect(await mahlzeitenVon(world.eigene.anmeldung.id)).toHaveLength(9)
  })

  it('nimmt Gliederungen aus Mahlzeiten, die zum Aufbau werden, und bringt sie zurück', async () => {
    const { anmeldung } = world.eigene
    await admin.veranstaltung.verwaltungPatch({ id: veranstaltungId, data: { beginn: tag(1) } })
    expect((await mahlzeitenVon(anmeldung.id)).every((mahlzeit) => !mahlzeit.startsWith('0'))).toBe(true)
    await admin.veranstaltung.verwaltungPatch({ id: veranstaltungId, data: { beginn: tag(0) } })
    expect(await mahlzeitenVon(anmeldung.id)).toHaveLength(9)
  })

  it('lehnt einen Aufbau nach dem Beginn ab', async () => {
    await expect(
      admin.veranstaltung.verwaltungPatch({ id: veranstaltungId, data: { aufbauBeginn: tag(1) } })
    ).rejects.toMatchObject(ungueltig)
  })

  it('bietet Mahlzeiten vom Aufbau nur der Crew an', async () => {
    const mahlzeit = await prisma.mahlzeit.findFirstOrThrow({ where: { veranstaltungId, nurCrew: true } })
    const eingabe = { mahlzeitenIds: [mahlzeit.id], uebernachtungsTage: [] }
    await expect(
      admin.anmeldung.verpflegungPatch({ ...eingabe, anmeldungId: world.eigene.anmeldung.id })
    ).rejects.toMatchObject(ungueltig)
    await admin.anmeldung.verpflegungPatch({ ...eingabe, anmeldungId })
    expect(await mahlzeitenVon(anmeldungId)).toHaveLength(1)
  })
})

describe('crew.patch', () => {
  it('richtet die Mahlzeiten nach dem Zeitraum und behält Änderungen von Hand', async () => {
    await admin.crew.patch({ anmeldungId, data: { zeitraum: zeitraum(-1, 0) } })
    expect(await mahlzeitenVon(anmeldungId)).toEqual(['-1 ABENDESSEN', '0 FRUEHSTUECK'])

    const mittag = await prisma.mahlzeit.findFirstOrThrow({
      where: { veranstaltungId, type: 'MITTAGESSEN', date: tag(-1) },
    })
    await admin.crew.mahlzeit({ anmeldungId, mahlzeitId: mittag.id, isst: true })
    await admin.crew.patch({ anmeldungId, data: { zeitraum: zeitraum(-1, 1) } })
    expect(await mahlzeitenVon(anmeldungId)).toContain('-1 MITTAGESSEN')
    expect(await mahlzeitenVon(anmeldungId)).toHaveLength(6)
  })

  it('lehnt Tage außerhalb ab', async () => {
    for (const falsch of [zeitraum(-3, 0), zeitraum(0, 4), { ...zeitraum(1, 2), naechte: [tag(0)] }]) {
      await expect(admin.crew.patch({ anmeldungId, data: { zeitraum: falsch } })).rejects.toMatchObject(ungueltig)
    }
  })

  it('vergibt nur Betten in Zimmern der Crew und vergisst das Bett beim Umzug', async () => {
    const [eigenes, zweites, fremdes] = [
      await createZimmer(2),
      await createZimmer(1),
      await createZimmer(2, world.fremde.ausschreibung.id),
    ]
    await admin.crew.patch({ anmeldungId, data: { raumId: eigenes.id, bett: 2 } })
    await expect(admin.crew.patch({ anmeldungId, data: { bett: 3 } })).rejects.toMatchObject(ungueltig)
    await expect(admin.crew.patch({ anmeldungId, data: { raumId: fremdes.id } })).rejects.toMatchObject(ungueltig)
    await admin.crew.patch({ anmeldungId, data: { raumId: zweites.id } })
    expect(await prisma.anmeldung.findUnique({ where: { id: anmeldungId } })).toMatchObject({
      schlafraumId: zweites.id,
      bett: null,
    })
  })

  it('ändert nur die bestätigte Crew', async () => {
    const data = { zeitraum: zeitraum(0, 1) }
    await expect(admin.crew.patch({ anmeldungId: world.eigene.anmeldung.id, data })).rejects.toMatchObject({
      code: 'NOT_FOUND',
    })
  })
})

describe('Aufgaben und Personen', () => {
  it('speichert Aufgaben in ihrer Reihenfolge und löscht fehlende', async () => {
    const orga = { name: 'ORGA', beschreibung: 'Organisation' }
    await admin.crew.aufgaben({ veranstaltungId, aufgaben: [orga, { name: 'SAN', beschreibung: '' }] })
    const { aufgaben } = await admin.crew.get({ veranstaltungId })
    await admin.crew.patch({ anmeldungId, data: { aufgabeId: aufgaben[0]!.id } })
    await admin.crew.aufgaben({ veranstaltungId, aufgaben: [{ id: aufgaben[1]!.id, name: 'Sanität', beschreibung: '' }] })
    const danach = await admin.crew.get({ veranstaltungId })
    expect(danach.aufgaben).toMatchObject([{ name: 'Sanität', beschreibung: null }])
    expect(danach.personen).toMatchObject([{ id: anmeldungId, aufgabeId: null }])
  })

  it('nimmt eine Person ohne E-Mail auf, aber nur einmal', async () => {
    const firstname = crypto.randomUUID()
    await prisma.person.update({ where: { id: world.admin.personId }, data: { firstname } })
    const eingabe = { veranstaltungId, ausschreibungId, personId: world.admin.personId, zeitraum: zeitraum(0, 1), aufgabeId: null }
    const { id } = await admin.crew.personCreate(eingabe)
    expect(await mahlzeitenVon(id)).toEqual(['0 ABENDESSEN', '1 FRUEHSTUECK'])
    expect(sendMail).not.toHaveBeenCalled()
    await expect(admin.crew.personCreate(eingabe)).rejects.toMatchObject(ungueltig)
    expect(await admin.crew.personen({ veranstaltungId, term: firstname })).toMatchObject([{ angemeldet: true }])
  })
})

it('zeigt und ändert die Crew nur mit einer Rolle in der Veranstaltung', async () => {
  const aufrufe = [
    leitung.crew.get({ veranstaltungId }),
    leitung.crew.personen({ veranstaltungId, term: 'Test' }),
    leitung.crew.patch({ anmeldungId, data: { bett: null } }),
    leitung.crew.mahlzeit({ anmeldungId, mahlzeitId: crypto.randomUUID(), isst: true }),
    leitung.crew.aufgaben({ veranstaltungId, aufgaben: [] }),
    leitung.crew.personCreate({
      veranstaltungId,
      ausschreibungId,
      personId: world.eigene.leitung.personId,
      zeitraum: zeitraum(0, 1),
      aufgabeId: null,
    }),
  ]
  for (const aufruf of aufrufe) await expect(aufruf).rejects.toMatchObject(verboten)
})

describe('Fragen im Formular', () => {
  const namen = async (entityId: string) => {
    const felder = await admin.customFields.list({ entity: 'unterveranstaltung', entityId })
    return felder.map(({ name }) => name).sort()
  }

  it('stellt der Crew nur ihre eigenen, Gliederungen auch die der Veranstaltung', async () => {
    expect(await namen(ausschreibungId)).toEqual(['Feld der Ausschreibung'])
    expect(await namen(world.eigene.ausschreibung.id)).toEqual(['Feld der Ausschreibung', 'Feld der Veranstaltung'])
  })
})
