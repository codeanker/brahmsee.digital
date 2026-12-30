import { beforeEach, describe, expect, it, vi } from 'vitest'

import prisma from '../../prisma.js'
import { callerFor, createVeranstaltung, createWorld, type World } from '../../test/fixtures.js'
import { sendMail } from '../../util/mail.js'

type Caller = Awaited<ReturnType<typeof callerFor>>

let world: World
let admin: Caller
let leitung: Caller
let veranstaltungId: string

beforeEach(async () => {
  vi.mocked(sendMail).mockClear()
  world = await createWorld()
  veranstaltungId = world.veranstaltung.id
  admin = await callerFor(world.admin)
  leitung = await callerFor(world.eigene.leitung)
})

const verboten = { code: 'FORBIDDEN' }
const ungueltig = { code: 'BAD_REQUEST' }

async function createHaus(name = 'Waldhaus', id = veranstaltungId) {
  const haus = await admin.unterbringung.unterkunftCreate({ veranstaltungId: id, data: { name, zusatz: null } })
  await admin.unterbringung.raeumeCreate({
    unterkunftId: haus.id,
    bezeichnung: 'Zimmer 1',
    art: 'ZIMMER',
    anzahl: 3,
    plaetze: 4,
  })
  const raeume = await prisma.schlafraum.findMany({ where: { unterkunftId: haus.id }, orderBy: { position: 'asc' } })
  return { id: haus.id, raeume }
}

async function createZelte(anzahl: number, gliederungId: string | null = null) {
  const zelttyp = await prisma.zelttyp.create({
    data: { name: `Typ ${crypto.randomUUID()}`, plaetze: 10, flaeche: 23.7, gewicht: 71 },
  })
  return prisma.zeltbestand.create({ data: { zelttypId: zelttyp.id, gliederungId, anzahl } })
}

const zahlen = (weiblich: number, maennlich = 0, divers = 0) => ({ weiblich, maennlich, divers })

describe('Unterkünfte', () => {
  it('zählt die Namen gleicher Zimmer weiter und lehnt doppelte ab', async () => {
    const { id, raeume } = await createHaus()
    expect(raeume.map(({ name }) => name)).toEqual(['Zimmer 1', 'Zimmer 2', 'Zimmer 3'])
    await expect(
      admin.unterbringung.raeumeCreate({ unterkunftId: id, bezeichnung: 'Zimmer 3', art: 'ZIMMER', anzahl: 1, plaetze: 2 })
    ).rejects.toMatchObject(ungueltig)
  })

  it('lässt nur bearbeiten, wer die Veranstaltung unterbringt', async () => {
    const { id, raeume } = await createHaus()
    const gruppeId = world.eigene.ausschreibung.id
    const raumId = raeume[0]!.id
    const aufrufe = [
      leitung.unterbringung.unterkunftCreate({ veranstaltungId, data: { name: 'X', zusatz: null } }),
      leitung.unterbringung.unterkunftPatch({ id, data: { name: 'X', zusatz: null } }),
      leitung.unterbringung.unterkunftRemove({ id }),
      leitung.unterbringung.raumPatch({ id: raumId, data: { name: 'X' } }),
      leitung.unterbringung.raeumeRemove({ unterkunftId: id, ids: [raumId] }),
      leitung.unterbringung.belegen({ veranstaltungId, gruppenIds: [gruppeId], ersetzen: false, belegungen: [] }),
      leitung.unterbringung.schlafplatzPatch({ anmeldungId: world.eigene.anmeldung.id, raumId: null }),
      leitung.unterbringung.zelteEinplanen({ veranstaltungId, zelte: [], benachrichtigen: false }),
      leitung.unterbringung.uebernehmen({ veranstaltungId }),
      leitung.unterbringung.get({ veranstaltungId }),
      leitung.unterbringung.zelte({ veranstaltungId }),
    ]
    for (const aufruf of aufrufe) await expect(aufruf).rejects.toMatchObject(verboten)
    expect(await prisma.schlafraum.count({ where: { unterkunftId: id } })).toBe(3)
  })

  it('übernimmt Räume ohne Belegung aus der vorigen Veranstaltung am selben Ort', async () => {
    const ort = await prisma.ort.create({ data: { name: 'Lagerplatz' } })
    const neue = await createVeranstaltung()
    const spaeter = new Date(world.veranstaltung.beginn.getTime() + 370 * 24 * 60 * 60 * 1000)
    await prisma.veranstaltung.update({ where: { id: veranstaltungId }, data: { ortId: ort.id } })
    await prisma.veranstaltung.update({
      where: { id: neue.id },
      data: { ortId: ort.id, beginn: spaeter, ende: spaeter },
    })
    const { raeume } = await createHaus()
    await admin.unterbringung.belegen({
      veranstaltungId,
      gruppenIds: [world.eigene.ausschreibung.id],
      ersetzen: false,
      belegungen: [{ gruppeId: world.eigene.ausschreibung.id, raumId: raeume[0]!.id, ...zahlen(3) }],
    })

    expect(await admin.unterbringung.vorlage({ veranstaltungId: neue.id })).toMatchObject({ id: veranstaltungId })
    await admin.unterbringung.uebernehmen({ veranstaltungId: neue.id })
    const { unterkuenfte } = await admin.unterbringung.get({ veranstaltungId: neue.id })
    expect(unterkuenfte.map(({ name, raeume }) => [name, raeume.length])).toEqual([['Waldhaus', 3]])
    expect(unterkuenfte[0]!.raeume.flatMap(({ belegungen }) => belegungen)).toEqual([])

    // Ein zweites Mal ändert nichts
    expect(await admin.unterbringung.uebernehmen({ veranstaltungId: neue.id })).toMatchObject({ unterkuenfte: 0 })
  })
})

describe('Belegung', () => {
  it('ergänzt vorhandene Zahlen oder ersetzt sie', async () => {
    const { raeume } = await createHaus()
    const [a, b] = [raeume[0]!, raeume[1]!]
    const gruppeId = world.eigene.ausschreibung.id
    const belege = (raumId: string, ersetzen: boolean, weiblich: number) =>
      admin.unterbringung.belegen({
        veranstaltungId,
        gruppenIds: [gruppeId],
        ersetzen,
        belegungen: [{ gruppeId, raumId, ...zahlen(weiblich) }],
      })
    const stand = async () => {
      const liste = await prisma.belegung.findMany({ where: { unterveranstaltungId: gruppeId } })
      return liste.map(({ schlafraumId, weiblich }) => [schlafraumId, weiblich])
    }
    await belege(a.id, false, 2)
    await belege(a.id, false, 1)
    expect(await stand()).toEqual([[a.id, 3]])
    await belege(b.id, true, 4)
    expect(await stand()).toEqual([[b.id, 4]])
  })

  it('nimmt keine Räume und Gliederungen anderer Veranstaltungen an', async () => {
    const andere = await createVeranstaltung()
    const { raeume } = await createHaus()
    const fremd = await createHaus('Anderes Haus', andere.id)
    const gruppeId = world.eigene.ausschreibung.id
    await expect(
      admin.unterbringung.belegen({
        veranstaltungId,
        gruppenIds: [gruppeId],
        ersetzen: false,
        belegungen: [{ gruppeId, raumId: fremd.raeume[0]!.id, ...zahlen(1) }],
      })
    ).rejects.toMatchObject(ungueltig)
    await expect(
      admin.unterbringung.raumPatch({
        id: fremd.raeume[0]!.id,
        data: { belegungen: [{ gruppeId, ...zahlen(1) }] },
      })
    ).rejects.toMatchObject(ungueltig)
    await expect(
      admin.unterbringung.belegen({
        veranstaltungId,
        gruppenIds: [gruppeId],
        ersetzen: false,
        belegungen: [{ gruppeId: world.fremde.ausschreibung.id, raumId: raeume[0]!.id, ...zahlen(1) }],
      })
    ).rejects.toMatchObject(ungueltig)
  })

  it('gibt Personen nur Räume ihrer Gliederung und löst sie, wenn die Gliederung auszieht', async () => {
    const { raeume } = await createHaus()
    const { anmeldung, ausschreibung } = world.eigene
    const raumId = raeume[0]!.id
    const platz = { anmeldungId: anmeldung.id, raumId }
    await expect(admin.unterbringung.schlafplatzPatch(platz)).rejects.toMatchObject(ungueltig)

    await admin.unterbringung.raumPatch({ id: raumId, data: { belegungen: [{ gruppeId: ausschreibung.id, ...zahlen(2) }] } })
    await admin.unterbringung.schlafplatzPatch(platz)
    const raumVon = async () => (await prisma.anmeldung.findUniqueOrThrow({ where: { id: anmeldung.id } })).schlafraumId
    expect(await raumVon()).toBe(raumId)

    await admin.unterbringung.raumPatch({ id: raumId, data: { belegungen: [] } })
    expect(await raumVon()).toBeNull()
  })
})

describe('Zelte aus dem Bestand', () => {
  it('plant nur ein, was im Zeitraum frei ist, und stellt nur Eingeplantes auf', async () => {
    const bestand = await createZelte(3)
    const gleichzeitig = await createVeranstaltung()
    const einplanen = (id: string, anzahl: number) =>
      admin.unterbringung.zelteEinplanen({ veranstaltungId: id, zelte: [{ id: bestand.id, anzahl }], benachrichtigen: false })
    await einplanen(gleichzeitig.id, 1)
    await expect(einplanen(veranstaltungId, 3)).rejects.toMatchObject(ungueltig)
    await einplanen(veranstaltungId, 2)

    const { id: unterkunftId } = await admin.unterbringung.unterkunftCreate({
      veranstaltungId,
      data: { name: 'Zeltplatz', zusatz: null },
    })
    const aufstellen = (anzahl: number) =>
      admin.unterbringung.zelteAufstellen({ unterkunftId, zeltbestandId: bestand.id, anzahl })
    await expect(aufstellen(3)).rejects.toMatchObject(ungueltig)
    await aufstellen(2)
    const zelte = await prisma.schlafraum.findMany({ where: { unterkunftId }, orderBy: { position: 'asc' } })
    expect(zelte.map(({ name, plaetze }) => [name, plaetze])).toEqual([
      ['Zelt 1', 10],
      ['Zelt 2', 10],
    ])
    // Aufgestellte Zelte bleiben eingeplant
    await expect(einplanen(veranstaltungId, 1)).rejects.toMatchObject(ungueltig)
  })

  it('bittet nur Gliederungen um Zelte, und nur auf Wunsch', async () => {
    const eigenes = await createZelte(2, world.eigene.gliederungId)
    const verband = await createZelte(2)
    const einplanen = (anzahl: number, benachrichtigen: boolean) =>
      admin.unterbringung.zelteEinplanen({
        veranstaltungId,
        zelte: [eigenes, verband].map(({ id }) => ({ id, anzahl })),
        benachrichtigen,
      })
    expect(await einplanen(1, false)).toEqual({ angefragt: 0 })
    expect(sendMail).not.toHaveBeenCalled()
    expect(await einplanen(2, true)).toEqual({ angefragt: 1 })
    expect(vi.mocked(sendMail).mock.calls.map(([mail]) => mail.to)).toEqual([[world.eigene.leitung.email]])
  })
})
