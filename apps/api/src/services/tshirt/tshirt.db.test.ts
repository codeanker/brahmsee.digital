import { beforeEach, describe, expect, it, vi } from 'vitest'

import prisma from '../../prisma.js'
import { callerFor, createWorld, day, type World } from '../../test/fixtures.js'
import { sendMail } from '../../util/mail.js'

type Caller = Awaited<ReturnType<typeof callerFor>>

let world: World
let admin: Caller
let leitung: Caller
let teilnehmer: Caller
let veranstaltungId: string
let anmeldungId: string
let groessen: { id: string; name: string }[]

const verboten = { code: 'FORBIDDEN' }
const ungueltig = { code: 'BAD_REQUEST' }

const einstellungen = {
  aktiv: true,
  bezeichnung: 'T-Shirt',
  bestellschluss: new Date(Date.now() + 5 * day),
  text: '',
  preisVorbestellt: 1800,
  preisVorOrt: 1900,
  crewKostenlos: true,
  imBeitragEnthalten: false,
  motivId: null,
  groessen: [
    { name: 'S', kinder: false, aktiv: true },
    { name: 'M', kinder: false, aktiv: true },
  ],
}

beforeEach(async () => {
  vi.mocked(sendMail).mockClear()
  vi.mocked(sendMail).mockResolvedValue({} as never)
  world = await createWorld()
  veranstaltungId = world.veranstaltung.id
  anmeldungId = world.eigene.anmeldung.id
  admin = await callerFor(world.admin)
  leitung = await callerFor(world.eigene.leitung)
  teilnehmer = await callerFor(world.eigene.teilnehmer)
  await prisma.anmeldung.updateMany({ where: { unterveranstaltung: { veranstaltungId } }, data: { status: 'BESTAETIGT' } })
  await admin.tshirt.einstellungenPatch({ veranstaltungId, data: einstellungen })
  groessen = await prisma.tshirtGroesse.findMany({ where: { veranstaltungId }, orderBy: { position: 'asc' } })
})

const bestellung = (mengen: Record<string, number>) => ({
  veranstaltungId,
  druckerei: 'Druck',
  betrag: 10_000,
  datum: new Date('2027-04-22'),
  geliefertAm: null,
  mengen,
})

describe('Einstellungen', () => {
  it('löscht nur Größen, die niemand bestellt hat', async () => {
    const [s, m] = groessen
    await teilnehmer.tshirt.eigenePatch({ anmeldungId, groesseId: s!.id })
    const behalte = (id: string, name: string) => ({ id, name, kinder: false, aktiv: true })
    await expect(
      admin.tshirt.einstellungenPatch({ veranstaltungId, data: { ...einstellungen, groessen: [behalte(m!.id, 'M')] } })
    ).rejects.toMatchObject(ungueltig)
    await admin.tshirt.einstellungenPatch({ veranstaltungId, data: { ...einstellungen, groessen: [behalte(s!.id, 'S')] } })
    expect((await admin.tshirt.einstellungen({ veranstaltungId })).groessen).toMatchObject([{ name: 'S', benutzt: true }])
  })

  it('braucht mit Angebot einen Bestellschluss', async () => {
    await expect(
      admin.tshirt.einstellungenPatch({ veranstaltungId, data: { ...einstellungen, bestellschluss: null } })
    ).rejects.toMatchObject(ungueltig)
  })
})

describe('Größe', () => {
  it('ist bis zur Bestellung bei der Druckerei änderbar', async () => {
    const [s, m] = groessen
    await teilnehmer.tshirt.eigenePatch({ anmeldungId, groesseId: s!.id })
    await admin.tshirt.bestellung(bestellung({ [s!.id]: 5 }))
    await expect(teilnehmer.tshirt.eigenePatch({ anmeldungId, groesseId: m!.id })).rejects.toMatchObject(ungueltig)
    await expect(leitung.tshirt.anmeldungPatch({ anmeldungId, groesseId: null })).rejects.toMatchObject(ungueltig)
  })

  it('lässt sich nach Bestellschluss nur nachtragen, wenn sie fehlt', async () => {
    const [s, m] = groessen
    await prisma.tshirtAngebot.update({ where: { veranstaltungId }, data: { bestellschluss: new Date('2020-01-01') } })
    await expect(teilnehmer.tshirt.eigenePatch({ anmeldungId, groesseId: s!.id })).rejects.toMatchObject(ungueltig)
    await prisma.anmeldung.update({ where: { id: anmeldungId }, data: { tshirtBestellt: true } })
    await teilnehmer.tshirt.eigenePatch({ anmeldungId, groesseId: s!.id })
    await expect(teilnehmer.tshirt.eigenePatch({ anmeldungId, groesseId: m!.id })).rejects.toMatchObject(ungueltig)
  })

  it('ändern nur die eigene Familie und die eigene Gliederung', async () => {
    const eingabe = { anmeldungId: world.fremde.anmeldung.id, groesseId: groessen[0]!.id }
    await expect(teilnehmer.tshirt.eigenePatch(eingabe)).rejects.toMatchObject({ code: 'NOT_FOUND' })
    await expect(leitung.tshirt.anmeldungPatch(eingabe)).rejects.toMatchObject({ code: 'NOT_FOUND' })
  })

  it('wird höchstens einmal am Tag nachgefragt', async () => {
    await prisma.anmeldung.update({ where: { id: anmeldungId }, data: { tshirtBestellt: true } })
    expect(await admin.tshirt.nachfragen({ veranstaltungId })).toEqual({ verschickt: 1, ausgelassen: 0 })
    expect(await admin.tshirt.nachfragen({ veranstaltungId })).toEqual({ verschickt: 0, ausgelassen: 1 })
    expect(sendMail).toHaveBeenCalledTimes(1)
  })
})

describe('Bestand', () => {
  it('bucht Ausgabe, Verkauf und Zählung', async () => {
    const [s] = groessen
    const id = s!.id
    await teilnehmer.tshirt.eigenePatch({ anmeldungId, groesseId: id })
    await admin.tshirt.bestellung(bestellung({ [id]: 4 }))
    const gruppeId = world.eigene.ausschreibung.id

    // Eins von vier ist vorbestellt, also sind drei frei
    const verkauf = (menge: number) => admin.tshirt.verkauf({ veranstaltungId, datum: new Date(), mengen: { [id]: menge } })
    await expect(verkauf(4)).rejects.toMatchObject(ungueltig)
    await verkauf(2)
    await admin.tshirt.ausgabe({ veranstaltungId, gruppeId, ausgegeben: true })
    await admin.tshirt.zaehlung({ veranstaltungId, gezaehlt: { [id]: 0 } })

    const { buchungen } = (await admin.tshirt.get({ veranstaltungId }))!
    expect(buchungen.map(({ art, betrag, mengen }) => ({ art, betrag, menge: mengen[id] }))).toEqual(
      expect.arrayContaining([
        { art: 'BESTELLUNG', betrag: 10_000, menge: 4 },
        { art: 'VERKAUF', betrag: 3_800, menge: 2 },
        { art: 'AUSGABE', betrag: null, menge: 1 },
        { art: 'ZAEHLUNG', betrag: null, menge: -1 },
      ])
    )
    await admin.tshirt.ausgabe({ veranstaltungId, gruppeId, ausgegeben: false })
    expect((await admin.tshirt.get({ veranstaltungId }))!.buchungen).toHaveLength(3)
  })
})

it('verwaltet T-Shirts nur mit einer Rolle in der Veranstaltung', async () => {
  const id = crypto.randomUUID()
  const aufrufe = [
    leitung.tshirt.get({ veranstaltungId }),
    leitung.tshirt.einstellungen({ veranstaltungId }),
    leitung.tshirt.einstellungenPatch({ veranstaltungId, data: einstellungen }),
    leitung.tshirt.reserve({ veranstaltungId, groesseId: id, reserve: 1 }),
    leitung.tshirt.druckerei({ veranstaltungId, druckerei: '', lieferungBis: null }),
    leitung.tshirt.bestellung(bestellung({})),
    leitung.tshirt.ausgabe({ veranstaltungId, gruppeId: id, ausgegeben: true }),
    leitung.tshirt.verkauf({ veranstaltungId, datum: new Date(), mengen: {} }),
    leitung.tshirt.zaehlung({ veranstaltungId, gezaehlt: {} }),
    leitung.tshirt.buchungRemove({ veranstaltungId, id }),
    leitung.tshirt.nachfragen({ veranstaltungId }),
  ]
  for (const aufruf of aufrufe) await expect(aufruf).rejects.toMatchObject(verboten)
})
