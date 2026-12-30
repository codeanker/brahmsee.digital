import { randomUUID } from 'node:crypto'

import { beforeEach, expect, it } from 'vitest'

import prisma from '../../prisma.js'
import { callerFor, createAccount, createWorld, type World } from '../../test/fixtures.js'

let world: World
let admin: Awaited<ReturnType<typeof callerFor>>
let veranstaltungId: string
const tag = (datum: string) => new Date(datum)

beforeEach(async () => {
  world = await createWorld()
  veranstaltungId = world.veranstaltung.id
  admin = await callerFor(world.admin)
  const mahlzeiten = await Promise.all(
    ['2027-05-01', '2027-05-02'].map((datum) =>
      prisma.mahlzeit.create({ data: { type: 'ABENDESSEN', date: tag(datum), veranstaltungId } })
    )
  )
  for (const { anmeldung } of [world.eigene, world.fremde]) {
    await prisma.anmeldung.update({
      where: { id: anmeldung.id },
      data: {
        status: 'BESTAETIGT',
        mahlzeiten: { connect: mahlzeiten.map(({ id }) => ({ id })) },
        person: { update: { essgewohnheit: 'VEGAN', weitereIntoleranzen: ['Erdnuss'] } },
      },
    })
  }
})

async function createPlan() {
  await admin.verpflegung.orteUndSchichten({
    veranstaltungId,
    warnen: true,
    orte: [{ name: 'Speisesaal', plaetze: 100, verantwortlich: null }],
    schichten: [
      { type: 'ABENDESSEN', von: '17:30', bis: '18:15' },
      { type: 'ABENDESSEN', von: '18:15', bis: '19:00' },
    ],
  })
  const { orte, schichten } = await admin.verpflegung.get({ veranstaltungId })
  return { ort: orte[0]!, frueh: schichten[0]!, spaet: schichten[1]! }
}

it('zeigt Gliederungen nur die eigenen Zahlen und Namen', async () => {
  const alle = await admin.verpflegung.get({ veranstaltungId })
  expect(alle.gruppen.map(({ gesamt }) => gesamt.vegan)).toEqual([1, 1])
  expect(alle.weitere.gesamt).toEqual([{ name: 'Erdnuss', personen: 2 }])

  const eigene = await (await callerFor(world.eigene.leitung)).verpflegung.get({ veranstaltungId })
  expect(eigene.gruppen.map(({ id }) => id)).toEqual([world.eigene.ausschreibung.id])
  expect(eigene.weitere.gesamt).toEqual([{ name: 'Erdnuss', personen: 1 }])
  expect(eigene.betroffene.map(({ gruppeId }) => gruppeId)).toEqual([world.eigene.ausschreibung.id])

  await expect((await callerFor(world.eigene.teilnehmer)).verpflegung.get({ veranstaltungId })).rejects.toMatchObject({
    code: 'FORBIDDEN',
  })
})

it('nennt Namen nur mit dem Recht auf Gesundheitsangaben und Bemerkungen nur mit dem auf Anmeldungen', async () => {
  await prisma.anmeldung.update({ where: { id: world.eigene.anmeldung.id }, data: { comment: 'Reist später an' } })
  const mitRechten = async (rechte: string[]) => {
    const account = await createAccount('USER')
    await prisma.account.update({ where: { id: account.id }, data: { zugang: 'VERWALTUNG' } })
    const rolle = await prisma.rolle.create({ data: { name: randomUUID(), beschreibung: '', geltung: 'VERANSTALTUNG', rechte } })
    await prisma.rollenvergabe.create({ data: { accountId: account.id, rolleId: rolle.id, veranstaltungId } })
    return (await callerFor({ ...account, zugang: 'VERWALTUNG' })).verpflegung.get({ veranstaltungId })
  }
  const mengen = await mitRechten(['verpflegung.ansehen'])
  expect(mengen).toMatchObject({ namenSichtbar: false, betroffene: [] })
  expect(mengen.gruppen.map(({ gesamt }) => gesamt.weitere)).toEqual([1, 1])

  const namen = await mitRechten(['verpflegung.ansehen', 'gesundheit.ansehen'])
  expect(namen.betroffene).toHaveLength(2)
  expect(namen.betroffene.map(({ hinweis }) => hinweis)).toEqual(['', ''])

  const alles = await mitRechten(['verpflegung.ansehen', 'gesundheit.ansehen', 'anmeldungen.ansehen'])
  expect(alles.betroffene.find(({ id }) => id === world.eigene.anmeldung.id)).toMatchObject({
    name: 'Kim Testkind',
    gruppe: 'Musterstadt',
    essgewohnheit: 'VEGAN',
    weitere: ['Erdnuss'],
    hinweis: 'Reist später an',
  })
})

it('lässt den Plan nur mit dem Recht für die Veranstaltung ändern', async () => {
  const { ort, frueh } = await createPlan()
  const leitung = await callerFor(world.eigene.leitung)
  const gruppeId = world.eigene.ausschreibung.id
  for (const aufruf of [
    leitung.verpflegung.orteUndSchichten({ veranstaltungId, warnen: false, orte: [], schichten: [] }),
    leitung.verpflegung.essensortSetzen({ gruppeId, essensortId: ort.id }),
    leitung.verpflegung.schichtSetzen({ gruppeId, type: 'ABENDESSEN', datum: null, schichtId: frueh.id }),
  ]) {
    await expect(aufruf).rejects.toMatchObject({ code: 'FORBIDDEN' })
  }
})

it('speichert Abweichungen einzelner Tage und verwirft sie mit einer neuen Vorgabe', async () => {
  const { ort, frueh, spaet } = await createPlan()
  const gruppeId = world.eigene.ausschreibung.id
  const setze = (schichtId: string | null, datum: Date | null) =>
    admin.verpflegung.schichtSetzen({ gruppeId, type: 'ABENDESSEN', datum, schichtId })
  const stand = async () => {
    const { gruppen, mahlzeiten } = await admin.verpflegung.get({ veranstaltungId })
    const gruppe = gruppen.find(({ id }) => id === gruppeId)!
    return mahlzeiten.map(({ id }) => gruppe.jeMahlzeit[id]!.schichtId)
  }
  await admin.verpflegung.essensortSetzen({ gruppeId, essensortId: ort.id })
  await setze(frueh.id, null)
  await setze(spaet.id, tag('2027-05-02'))
  expect(await stand()).toEqual([frueh.id, spaet.id])
  await setze(null, tag('2027-05-01'))
  expect(await stand()).toEqual([null, spaet.id])
  await setze(spaet.id, null)
  expect(await stand()).toEqual([spaet.id, spaet.id])
})

it('ändert keine Orte und Schichten anderer Veranstaltungen', async () => {
  const { ort, frueh } = await createPlan()
  const andere = await createWorld()
  await expect(
    admin.verpflegung.orteUndSchichten({
      veranstaltungId: andere.veranstaltung.id,
      warnen: true,
      orte: [{ id: ort.id, name: 'Fremd', plaetze: 1, verantwortlich: null }],
      schichten: [],
    })
  ).rejects.toThrow()
  const gruppeId = andere.eigene.ausschreibung.id
  await expect(admin.verpflegung.essensortSetzen({ gruppeId, essensortId: ort.id })).rejects.toMatchObject({
    code: 'BAD_REQUEST',
  })
  await expect(
    admin.verpflegung.schichtSetzen({ gruppeId, type: 'ABENDESSEN', datum: null, schichtId: frueh.id })
  ).rejects.toMatchObject({ code: 'BAD_REQUEST' })
  expect(await prisma.essensort.findUnique({ where: { id: ort.id } })).toMatchObject({ name: 'Speisesaal' })
})
