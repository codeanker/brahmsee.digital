import { beforeEach, expect, it } from 'vitest'

import prisma from '../../prisma.js'
import { callerFor, createWorld, type World } from '../../test/fixtures.js'

let world: World
let admin: Awaited<ReturnType<typeof callerFor>>

beforeEach(async () => {
  world = await createWorld()
  admin = await callerFor(world.admin)
})

const ungueltig = { code: 'BAD_REQUEST' }
const typ = (plaetze = 10) => ({ name: `Typ ${crypto.randomUUID()}`.slice(0, 50), plaetze, flaeche: 23.7, gewicht: 71 })
const bestand = (zelttypId: string, gliederungId: string | null = null) => ({
  gliederungId,
  zelttypId,
  anzahl: 2,
  baujahr: 2015,
  zustand: 'EINSATZBEREIT' as const,
  mangel: 'wird ohne Defekt nicht gespeichert',
  lagerort: null,
  ansprechperson: null,
  bemerkung: null,
})

it('lässt den Bestand nur mit einer Rolle für alles ändern', async () => {
  const { id: zelttypId } = await admin.zelt.typSpeichern({ data: typ() })
  const { id } = await admin.zelt.speichern({ data: bestand(zelttypId) })
  for (const account of [world.eigene.leitung, world.eigene.teilnehmer]) {
    const caller = await callerFor(account)
    for (const aufruf of [
      caller.zelt.typSpeichern({ data: typ() }),
      caller.zelt.typRemove({ id: zelttypId }),
      caller.zelt.speichern({ id, data: bestand(zelttypId) }),
      caller.zelt.remove({ id }),
    ]) {
      await expect(aufruf).rejects.toMatchObject({ code: 'FORBIDDEN' })
    }
  }
})

it('filtert nach Besitzer und nennt den nächsten Einsatz', async () => {
  const { id: zelttypId } = await admin.zelt.typSpeichern({ data: typ() })
  const { id } = await admin.zelt.speichern({ data: bestand(zelttypId, world.eigene.gliederungId) })
  const verband = await admin.zelt.speichern({ data: bestand(zelttypId) })
  await prisma.zelteinsatz.create({ data: { veranstaltungId: world.veranstaltung.id, zeltbestandId: id, anzahl: 2 } })

  const alle = await admin.zelt.table({ filter: { zelttyp: [zelttypId] } })
  expect(alle.data.map((zelt) => zelt.id)).toEqual([verband.id, id])
  expect(alle.data[1]).toMatchObject({
    mangel: null,
    naechsterEinsatz: { anzahl: 2, veranstaltung: { name: world.veranstaltung.name } },
  })
  const eigene = await admin.zelt.table({ filter: { zelttyp: [zelttypId], gehoert: [world.eigene.gliederungId] } })
  expect(eigene.data.map((zelt) => zelt.id)).toEqual([id])
  const landesverband = await admin.zelt.table({ filter: { zelttyp: [zelttypId], gehoert: ['landesverband'] } })
  expect(landesverband.data.map((zelt) => zelt.id)).toEqual([verband.id])
})

it('löscht nichts, was noch gebraucht wird', async () => {
  const { id: zelttypId } = await admin.zelt.typSpeichern({ data: typ() })
  const { id } = await admin.zelt.speichern({ data: bestand(zelttypId) })
  await prisma.zelteinsatz.create({ data: { veranstaltungId: world.veranstaltung.id, zeltbestandId: id, anzahl: 1 } })
  await expect(admin.zelt.remove({ id })).rejects.toMatchObject(ungueltig)
  await expect(admin.zelt.typRemove({ id: zelttypId })).rejects.toMatchObject(ungueltig)
  await prisma.zelteinsatz.deleteMany({ where: { zeltbestandId: id } })
  await admin.zelt.remove({ id })
  await admin.zelt.typRemove({ id: zelttypId })
})

it('gibt neue Plätze an aufgestellte Zelte weiter', async () => {
  const data = typ(10)
  const { id: zelttypId } = await admin.zelt.typSpeichern({ data })
  const { id } = await admin.zelt.speichern({ data: bestand(zelttypId) })
  const { raeume } = await prisma.unterkunft.create({
    data: {
      name: 'Zeltplatz',
      veranstaltungId: world.veranstaltung.id,
      raeume: { create: { name: 'Zelt 1', art: 'ZELT', plaetze: 10, zeltbestandId: id } },
    },
    include: { raeume: true },
  })
  await admin.zelt.typSpeichern({ id: zelttypId, data: { ...data, plaetze: 12 } })
  expect(await prisma.schlafraum.findUnique({ where: { id: raeume[0]!.id } })).toMatchObject({ plaetze: 12 })
})
