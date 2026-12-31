import { randomUUID } from 'node:crypto'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import prisma from '../../prisma.js'
import { callerFor, createAccount, createAnmeldung, createUnterveranstaltung, createWorld, type World } from '../../test/fixtures.js'
import { sendMail } from '../../util/mail.js'
import { heute } from '../../util/zugriff.js'

type Caller = Awaited<ReturnType<typeof callerFor>>

let world: World
let admin: Caller
let crew: Caller
let crewId: string
let veranstaltungId: string
let anmeldungId: string
let freigabeId: string

const vorTagen = (tage: number) => new Date(heute().getTime() - tage * 24 * 60 * 60 * 1000)
const iban = 'DE89370400440532013000'
const halt = (ort: string) => ({ text: `Musterweg 1, 24000 ${ort}`, ort, lat: null, lon: null })
const fahrt = () => ({
  hinAm: vorTagen(8),
  hinZweck: 'Aufbau',
  rueckAm: vorTagen(5),
  rueckZweck: 'Abbau',
  orte: [halt('Musterstadt'), halt('Zielort')],
  km: 100 as number | null,
  abweichung: null,
  mitfahrende: null as string | null,
  betrag: null as number | null,
  belegId: null as string | null,
})
type Eingabe = Parameters<Caller['reisekosten']['speichern']>[0]
const reicheEin = (daten: Partial<Eingabe> = {}) =>
  crew.reisekosten.speichern({ freigabeId, art: 'AUTO', fahrten: [fahrt()], einreichen: true, ...daten })
const lade = (id: string) => prisma.reisekostenabrechnung.findUniqueOrThrow({ where: { id }, include: { buchung: true, fahrten: true } })
const einzige = async () => (await prisma.reisekostenabrechnung.findFirstOrThrow({ where: { freigabeId }, orderBy: { createdAt: 'desc' } })).id

async function createBeleg(vonId: string) {
  return prisma.beleg.create({
    data: {
      von: { connect: { id: vonId } },
      datei: { create: { provider: 'LOCAL', key: randomUUID(), uploaded: true, mimetype: 'application/pdf', filename: 'fahrkarte.pdf' } },
    },
  })
}

beforeEach(async () => {
  world = await createWorld()
  veranstaltungId = world.veranstaltung.id
  admin = await callerFor(world.admin)
  await prisma.veranstaltung.update({ where: { id: veranstaltungId }, data: { beginn: vorTagen(8), ende: vorTagen(5) } })
  const { id: ausschreibungId } = await createUnterveranstaltung(veranstaltungId, world.eigene.gliederungId, { type: 'CREW' })
  const { teilnehmer } = world.eigene
  crewId = teilnehmer.id
  crew = await callerFor(teilnehmer)
  anmeldungId = (await createAnmeldung(ausschreibungId, world.eigene.gliederungId, crewId)).id
  await prisma.anmeldung.update({
    where: { id: anmeldungId },
    data: { status: 'BESTAETIGT', anreise: vorTagen(8), abreise: vorTagen(5) },
  })
  await prisma.bankverbindung.create({ data: { accountId: crewId, inhaber: 'Test USER', iban } })
  await admin.reisekosten.erlauben({ anmeldungIds: [anmeldungId] })
  freigabeId = (await prisma.reisekostenfreigabe.findUniqueOrThrow({ where: { anmeldungId } })).id
  vi.mocked(sendMail).mockClear()
  vi.mocked(sendMail).mockResolvedValue({} as never)
})

type Fassung = Awaited<ReturnType<Caller['reisekosten']['saetze']>>['fassungen'][number]
const satzDaten = (fassung: Fassung) => ({
  gueltigAb: fassung.gueltigAb,
  stufen: fassung.stufen,
  jeHinUndRueck: fassung.jeHinUndRueck,
  festerBetrag: fassung.festerBetrag,
  materialJeKm: fassung.materialJeKm,
  strecke: fassung.strecke,
  abweichungErlaubt: fassung.abweichungErlaubt,
  startVorschlagen: fassung.startVorschlagen,
  belegPflicht: fassung.belegPflicht,
  frist: fassung.frist,
  mitfahrendeAbfragen: fassung.mitfahrendeAbfragen,
})
const ungueltig = { code: 'BAD_REQUEST' }

describe('Rechte', () => {
  it('nur wer Finanzen freigeben darf, wählt Personen und sieht Abrechnungen', async () => {
    await reicheEin()
    const id = await einzige()
    for (const caller of [crew, await callerFor(world.eigene.leitung)]) {
      const versuche = [
        caller.reisekosten.freigaben({ veranstaltungId }),
        caller.reisekosten.erlauben({ anmeldungIds: [anmeldungId], erlaubt: false }),
        caller.reisekosten.formularSenden({ veranstaltungId, anmeldungIds: [anmeldungId] }),
        caller.reisekosten.list({ veranstaltungId }),
        caller.reisekosten.get({ id }),
        caller.reisekosten.zurueckweisen({ id, stand: 'ABGELEHNT', nachricht: 'Nein' }),
        caller.reisekosten.saetze(),
      ]
      for (const versuch of versuche) await expect(versuch).rejects.toMatchObject({ code: 'FORBIDDEN' })
    }
    expect((await lade(id)).stand).toBe('EINGEREICHT')
  })

  it('das Formular sieht nur die Person selbst', async () => {
    await expect(crew.reisekosten.eigene({ freigabeId })).resolves.toMatchObject({ person: 'Kim Testkind', kartendienst: false })
    for (const caller of [admin, await callerFor(world.fremde.teilnehmer)]) {
      await expect(caller.reisekosten.eigene({ freigabeId })).rejects.toMatchObject({ code: 'NOT_FOUND' })
      await expect(
        caller.reisekosten.speichern({ freigabeId, art: 'AUTO', fahrten: [fahrt()], einreichen: false })
      ).rejects.toMatchObject({ code: 'NOT_FOUND' })
    }
  })

  it('wer nicht zur Crew gehört, lässt sich nicht freigeben', async () => {
    await expect(admin.reisekosten.erlauben({ anmeldungIds: [world.eigene.anmeldung.id] })).rejects.toThrow()
  })

  it('die Rolle Finanzen einer Veranstaltung ändert keine Sätze', async () => {
    const account = await createAccount('USER')
    await prisma.account.update({ where: { id: account.id }, data: { zugang: 'VERWALTUNG' } })
    const rolle = await prisma.rolle.findFirstOrThrow({ where: { name: 'Veranstaltungsleitung' } })
    await prisma.rollenvergabe.create({ data: { accountId: account.id, rolleId: rolle.id, veranstaltungId } })
    const leitung = await callerFor({ ...account, zugang: 'VERWALTUNG' })
    const { bearbeitbar, fassungen } = await leitung.reisekosten.saetze()
    expect(bearbeitbar).toBe(false)
    await expect(leitung.reisekosten.satzSpeichern({ id: fassungen[0]!.id, daten: satzDaten(fassungen[0]!) })).rejects.toMatchObject({ code: 'FORBIDDEN' })
  })
})

describe('Formular', () => {
  it('geht nur an Personen mit Konto', async () => {
    const ohne = await createAnmeldung(
      (await prisma.unterveranstaltung.findFirstOrThrow({ where: { veranstaltungId, type: 'CREW' } })).id,
      world.eigene.gliederungId
    )
    await prisma.anmeldung.update({ where: { id: ohne.id }, data: { status: 'BESTAETIGT' } })
    await admin.reisekosten.erlauben({ anmeldungIds: [ohne.id] })
    await expect(
      admin.reisekosten.formularSenden({ veranstaltungId, anmeldungIds: [ohne.id, anmeldungId] })
    ).resolves.toEqual({ verschickt: 1, ohneKonto: ['Kim Testkind'] })
    expect(sendMail).toHaveBeenCalledTimes(1)
    const { crew: zeilen } = await admin.reisekosten.freigaben({ veranstaltungId })
    expect(zeilen.map(({ stand }) => stand).sort()).toEqual(['GESENDET', 'OHNE_FORMULAR'])
  })

  it('zeigt die E-Mail mit den Angaben aus der Blende', async () => {
    const { html } = await admin.reisekosten.formularVorschau({
      anmeldungId,
      daten: { material: true, transportiert: 'Zelte <b>', nachricht: 'Danke dir', abgabeBis: heute() },
    })
    expect(html).toContain('Danke dir')
    expect(html).not.toContain('Zelte <b>')
  })
})

describe('Einreichen', () => {
  it('rechnet auf dem Server und legt eine offene Auslage an', async () => {
    await reicheEin()
    const { stand, betrag, buchung } = await lade(await einzige())
    // 200 km: 100 zu 20 Cent und 100 zu 15 Cent
    expect({ stand, betrag }).toEqual({ stand: 'EINGEREICHT', betrag: 3500 })
    expect(buchung).toMatchObject({ stand: 'ZU_PRUEFEN', zahlweg: 'AUSGELEGT', betrag: 3500, iban, veranstaltungId })
    await expect(reicheEin()).rejects.toMatchObject(ungueltig)
    await expect(reicheEin({ id: await einzige() })).rejects.toMatchObject(ungueltig)
  })

  it('nimmt für Material den festen Satz', async () => {
    await admin.reisekosten.erlauben({ anmeldungIds: [anmeldungId], material: true })
    await reicheEin()
    expect((await lade(await einzige())).betrag).toBe(6000)
  })

  it('ein Entwurf darf Lücken haben, eine eingereichte Abrechnung nicht', async () => {
    const luecke = { ...fahrt(), hinAm: null, rueckAm: null, km: null }
    await reicheEin({ fahrten: [luecke], einreichen: false })
    const id = await einzige()
    const fehler = [
      { fahrten: [] },
      { fahrten: [luecke] },
      { fahrten: [{ ...fahrt(), km: null }] },
      { fahrten: [{ ...fahrt(), hinAm: vorTagen(-1), rueckAm: null }] },
      { fahrten: [{ ...fahrt(), rueckAm: vorTagen(9) }] },
      { fahrten: [fahrt(), fahrt()] },
    ]
    for (const daten of fehler) await expect(reicheEin({ id, ...daten })).rejects.toMatchObject(ungueltig)
    expect(await lade(id)).toMatchObject({ stand: 'ENTWURF', buchungId: null })
    await crew.reisekosten.entwurfRemove({ freigabeId, id })
    expect(await prisma.reisekostenabrechnung.count({ where: { freigabeId } })).toBe(0)
  })

  it('Hin- und Rückfahrt dürfen verschiedene Strecken sein, eine dritte Richtung nicht', async () => {
    const hin = { ...fahrt(), rueckAm: null }
    const rueck = { ...fahrt(), hinAm: null, km: 120 }
    await expect(reicheEin({ fahrten: [hin, rueck, rueck] })).rejects.toMatchObject(ungueltig)
    await reicheEin({ fahrten: [hin, rueck] })
    expect(await lade(await einzige())).toMatchObject({ stand: 'EINGEREICHT', fahrten: [{ km: 100 }, { km: 120 }] })
  })

  it('geht nicht ohne Freigabe, nach der Frist und ohne Konto', async () => {
    await prisma.reisekostenfreigabe.update({ where: { id: freigabeId }, data: { erlaubt: false } })
    await expect(reicheEin()).rejects.toMatchObject({ code: 'FORBIDDEN' })
    await prisma.reisekostenfreigabe.update({ where: { id: freigabeId }, data: { erlaubt: true, abgabeBis: vorTagen(1) } })
    await expect(reicheEin()).rejects.toMatchObject(ungueltig)
    await prisma.reisekostenfreigabe.update({ where: { id: freigabeId }, data: { abgabeBis: heute() } })
    await prisma.bankverbindung.delete({ where: { accountId: crewId } })
    await expect(reicheEin()).rejects.toMatchObject(ungueltig)
  })

  it('Bahn braucht den eigenen Beleg', async () => {
    const [eigener, fremder] = [await createBeleg(crewId), await createBeleg(world.fremde.teilnehmer.id)]
    const bahn = (belegId: string | null) => reicheEin({ art: 'BAHN', fahrten: [{ ...fahrt(), betrag: 5890, belegId }] })
    await expect(bahn(null)).rejects.toMatchObject(ungueltig)
    await expect(bahn(fremder.id)).rejects.toMatchObject(ungueltig)
    await bahn(eigener.id)
    const { buchungId, betrag } = await lade(await einzige())
    expect(betrag).toBe(5890)
    expect(await prisma.beleg.findUniqueOrThrow({ where: { id: eigener.id } })).toMatchObject({ buchungId, veranstaltungId })
  })
})

describe('Prüfen', () => {
  const postenVon = async (id: string) => (await lade(id)).buchung!.postenId!

  it('freigegebene Reisekosten stehen im Ist und lassen sich auszahlen', async () => {
    await reicheEin()
    const id = await einzige()
    const postenId = await postenVon(id)
    await expect(admin.reisekosten.freigeben({ id, postenId, betrag: 1, nachricht: '' })).rejects.toMatchObject(ungueltig)
    await admin.reisekosten.freigeben({ id, postenId, nachricht: 'Danke' })
    expect((await lade(id)).buchung).toMatchObject({ stand: 'GEBUCHT', betrag: 3500 })
    expect(vi.mocked(sendMail).mock.calls[0]![0]).toMatchObject({
      subject: 'Deine Abrechnung ist freigegeben',
      text: expect.stringContaining('Danke') as string,
    })
    await expect(admin.reisekosten.freigeben({ id, postenId, nachricht: '' })).rejects.toMatchObject({ code: 'CONFLICT' })

    const { offen } = await admin.finanzen.auszahlung({ veranstaltungId })
    expect(offen).toMatchObject([{ betrag: 3500, reisekosten: { art: 'AUTO' } }])
    await admin.finanzen.kontoPatch({ veranstaltungId, inhaber: 'Musterverband', iban })
    await admin.finanzen.auszahlen({
      veranstaltungId,
      buchungIds: offen.map((buchung) => buchung.id),
      ausfuehrenAm: heute(),
      verwendungszweck: 'Reisekosten',
    })
    expect((await admin.reisekosten.list({ veranstaltungId })).abrechnungen).toMatchObject([{ stand: 'ERSTATTET', km: 200 }])
    await expect(admin.reisekosten.zurueckweisen({ id, stand: 'ZURUECKGEGEBEN', nachricht: 'x' })).rejects.toMatchObject(ungueltig)
  })

  it('zurückgegebene Abrechnungen lassen sich ändern und mit demselben Beleg neu einreichen', async () => {
    const beleg = await createBeleg(crewId)
    const fahrten = [{ ...fahrt(), betrag: 5000, belegId: beleg.id }]
    await reicheEin({ art: 'BAHN', fahrten })
    const id = await einzige()
    const { buchungId } = await lade(id)
    await admin.reisekosten.zurueckweisen({ id, stand: 'ZURUECKGEGEBEN', nachricht: 'Betrag prüfen' })
    expect(await prisma.finanzbuchung.count({ where: { id: buchungId! } })).toBe(0)
    expect(vi.mocked(sendMail).mock.calls[0]![0].variables).toMatchObject({ link: expect.stringContaining(freigabeId) as string })
    expect((await crew.reisekosten.eigene({ freigabeId })).abrechnungen).toMatchObject([{ stand: 'ZURUECKGEGEBEN', nachricht: 'Betrag prüfen' }])

    // Die Frist gilt für Nachbesserungen nicht
    await prisma.reisekostenfreigabe.update({ where: { id: freigabeId }, data: { abgabeBis: vorTagen(1) } })
    await reicheEin({ id, art: 'BAHN', fahrten: [{ ...fahrten[0]!, betrag: 4500 }] })
    expect(await lade(id)).toMatchObject({ stand: 'EINGEREICHT', betrag: 4500, buchung: { betrag: 4500 } })
  })

  it('nach der Freigabe hebt eine Gegenbuchung den Betrag auf', async () => {
    await reicheEin()
    const id = await einzige()
    await admin.reisekosten.freigeben({ id, postenId: await postenVon(id), nachricht: '' })
    await admin.reisekosten.zurueckweisen({ id, stand: 'ZURUECKGEGEBEN', nachricht: 'Doch falsch' })
    const summe = await prisma.finanzbuchung.aggregate({ where: { veranstaltungId, stand: 'GEBUCHT' }, _sum: { betrag: true }, _count: true })
    expect(summe).toMatchObject({ _count: 2, _sum: { betrag: 0 } })
    expect((await admin.finanzen.auszahlung({ veranstaltungId })).offen).toEqual([])
    await reicheEin({ id })
    expect((await lade(id)).stand).toBe('EINGEREICHT')
  })

  it('abgelehnte Abrechnungen bleiben mit Grund stehen', async () => {
    await reicheEin()
    const id = await einzige()
    await admin.reisekosten.zurueckweisen({ id, stand: 'ABGELEHNT', nachricht: 'Nicht vereinbart' })
    expect(await lade(id)).toMatchObject({ stand: 'ABGELEHNT', buchung: { stand: 'ABGELEHNT', ablehnungsgrund: 'Nicht vereinbart' } })
    await expect(reicheEin({ id })).rejects.toMatchObject(ungueltig)
  })

  it('Entwürfe bleiben für die Prüfung unsichtbar', async () => {
    await reicheEin({ einreichen: false })
    expect((await admin.reisekosten.list({ veranstaltungId })).abrechnungen).toEqual([])
    await expect(admin.reisekosten.get({ id: await einzige() })).rejects.toMatchObject({ code: 'NOT_FOUND' })
  })

  it('zeigt den Abgleich mit den Regeln', async () => {
    await reicheEin()
    const abrechnung = await admin.reisekosten.get({ id: await einzige() })
    expect(abrechnung).toMatchObject({ eigene: false, freigebbar: true, buchung: { hatIban: true, gebucht: 0 } })
    expect(JSON.stringify(abrechnung)).not.toContain(iban)
    expect(abrechnung.abgleich.filter(({ ok }) => !ok).map(({ titel }) => titel)).toEqual(['Kilometer von Hand eingetragen'])
  })
})

it('eine neue Fassung der Sätze gilt ab ihrem Tag und nur einmal', async () => {
  const { fassungen } = await admin.reisekosten.saetze()
  const daten = {
    ...satzDaten(fassungen.at(-1)!),
    materialJeKm: 50,
    gueltigAb: vorTagen(6),
  }
  const { id } = await admin.reisekosten.satzSpeichern({ daten })
  try {
    await expect(admin.reisekosten.satzSpeichern({ daten })).rejects.toMatchObject(ungueltig)
    await admin.reisekosten.erlauben({ anmeldungIds: [anmeldungId], material: true })
    // Die Hinfahrt war vor dem Wechsel
    await reicheEin()
    expect((await lade(await einzige())).betrag).toBe(6000)
  } finally {
    await prisma.reisekostensatz.delete({ where: { id } })
  }
})
