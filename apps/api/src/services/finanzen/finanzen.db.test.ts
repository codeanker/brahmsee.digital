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
let veranstaltungId: string

const iban = 'DE89370400440532013000'
const ungueltig = { code: 'BAD_REQUEST' }
const posten = async (name: string) => (await prisma.finanzposten.findFirstOrThrow({ where: { veranstaltungId, name } })).id
const istVon = async (name: string) =>
  (await admin.finanzen.get({ veranstaltungId })).bereiche.flatMap((bereich) => bereich.posten).find((eintrag) => eintrag.name === name)!

async function mitRolle(name: string) {
  const account = await createAccount('USER')
  await prisma.account.update({ where: { id: account.id }, data: { zugang: 'VERWALTUNG' } })
  const { id: rolleId } = await prisma.rolle.findFirstOrThrow({ where: { name } })
  await prisma.rollenvergabe.create({ data: { accountId: account.id, rolleId, veranstaltungId } })
  return callerFor({ ...account, zugang: 'VERWALTUNG' })
}

const createDatei = (uploadedById?: string) =>
  prisma.file.create({
    data: { provider: 'LOCAL', key: randomUUID(), uploaded: true, mimetype: 'image/png', filename: 'beleg.png', uploadedById },
  })

beforeEach(async () => {
  world = await createWorld()
  veranstaltungId = world.veranstaltung.id
  admin = await callerFor(world.admin)
  crew = await callerFor(world.eigene.teilnehmer)
  const { id } = await createUnterveranstaltung(veranstaltungId, world.eigene.gliederungId, { type: 'CREW' })
  const anmeldung = await createAnmeldung(id, world.eigene.gliederungId, world.eigene.teilnehmer.id)
  await prisma.anmeldung.update({ where: { id: anmeldung.id }, data: { status: 'BESTAETIGT' } })
  await admin.finanzen.anlegen({ veranstaltungId, ausVoriger: false })
  vi.mocked(sendMail).mockClear()
})

describe('Rechte', () => {
  it('die Finanzen sieht nur, wer eine Rolle für die ganze Veranstaltung hat', async () => {
    const kiosk = await mitRolle('Kiosk')
    for (const caller of [crew, await callerFor(world.eigene.leitung), kiosk]) {
      const versuche = [
        caller.finanzen.get({ veranstaltungId }),
        caller.finanzen.buchungen({ veranstaltungId }),
        caller.finanzen.kasse({ veranstaltungId }),
        caller.finanzen.auszahlung({ veranstaltungId }),
        caller.finanzen.eingang({ veranstaltungId }),
        caller.abrechnung.list({ veranstaltungId }),
        caller.abrechnung.anlegen({ veranstaltungId }),
      ]
      for (const versuch of versuche) await expect(versuch).rejects.toMatchObject({ code: 'FORBIDDEN' })
    }
    await expect(kiosk.finanzen.kiosk({ veranstaltungId })).resolves.toMatchObject({ artikel: [] })
  })

  it('eine Rolle gilt nicht für eine andere Veranstaltung', async () => {
    const finanzen = await mitRolle('Finanzen')
    await expect(finanzen.finanzen.get({ veranstaltungId })).resolves.toMatchObject({ veranstaltungId })
    const andere = await createWorld()
    await admin.finanzen.anlegen({ veranstaltungId: andere.veranstaltung.id, ausVoriger: false })
    await expect(finanzen.finanzen.get({ veranstaltungId: andere.veranstaltung.id })).rejects.toMatchObject({ code: 'FORBIDDEN' })
    const fremderPosten = await prisma.finanzposten.findFirstOrThrow({ where: { veranstaltungId: andere.veranstaltung.id } })
    await expect(
      finanzen.finanzen.buchungCreate({
        veranstaltungId,
        richtung: 'AUSGABE',
        gegenueber: 'Laden',
        betreff: 'Fremder Posten',
        betrag: 100,
        umsatzsteuer: null,
        datum: heute(),
        postenId: fremderPosten.id,
        zahlweg: 'KASSE',
      })
    ).rejects.toMatchObject(ungueltig)
    await expect(finanzen.finanzen.uebernehmen({ veranstaltungId })).rejects.toMatchObject({ code: 'FORBIDDEN' })
  })
})

it('Kalkulation wird zum Plan, auch beim zweiten Mal ohne doppelte Posten', async () => {
  const daten = { veranstaltungId, zahlende: 100, helfende: 10, naechte: 3, beitrag: 5000, zuschuss: 0 }
  await admin.finanzen.kalkulationPatch({ ...daten, schlafplaetze: [{ name: 'Zelte', personen: 100, preisProNacht: 1000, zahlend: true }] })
  await admin.finanzen.uebernehmen({ veranstaltungId })
  await admin.finanzen.uebernehmen({ veranstaltungId })
  expect(await istVon('Teilnahmebeiträge')).toMatchObject({ planEinnahmen: 500_000 })
  expect(await istVon('Zelte, Teilnehmende')).toMatchObject({ planAusgaben: 300_000, ausSchlafplatz: true })
  expect(await prisma.finanzposten.count({ where: { veranstaltungId, name: 'Zelte, Teilnehmende' } })).toBe(1)
})

describe('Belege und Auslagen', () => {
  const reicheEin = async () => {
    const datei = await createDatei(world.eigene.teilnehmer.id)
    const { id: belegId } = await crew.finanzen.belegCreate({ dateiId: datei.id, notiz: 'Seile', veranstaltungId })
    await crew.finanzen.bankverbindungPatch({ inhaber: 'Test USER', iban: 'DE89 3704 0044 0532 0130 00' })
    await crew.finanzen.auslageEinreichen({ belegId, veranstaltungId, betreff: 'Seile', betrag: 1999, datum: heute() })
    const [buchung] = await admin.finanzen.buchungen({ veranstaltungId })
    return { belegId, buchung: buchung! }
  }

  it('nur die Crew gibt Belege ab, und nur eigene Dateien', async () => {
    const datei = await createDatei(world.fremde.teilnehmer.id)
    const fremd = await callerFor(world.fremde.teilnehmer)
    await expect(fremd.finanzen.belegCreate({ dateiId: datei.id })).rejects.toMatchObject({ code: 'FORBIDDEN' })
    await expect(crew.finanzen.belegCreate({ dateiId: datei.id })).rejects.toThrow()
    await expect(
      crew.finanzen.belegCreate({ dateiId: (await createDatei(world.eigene.teilnehmer.id)).id, veranstaltungId: randomUUID() })
    ).rejects.toMatchObject({ code: 'FORBIDDEN' })
  })

  it('eine Auslage zählt erst nach der Prüfung, die Kontonummer steht nirgends in der Liste', async () => {
    const { buchung, belegId } = await reicheEin()
    expect(buchung).toMatchObject({ stand: 'ZU_PRUEFEN', hatIban: true, belege: [{ id: belegId }] })
    expect(JSON.stringify(buchung)).not.toContain(iban)
    await expect(crew.finanzen.eigenerBelegRemove({ id: belegId })).rejects.toMatchObject(ungueltig)

    const postenId = await posten('Fahrtkosten Helfende')
    expect((await istVon('Fahrtkosten Helfende')).istAusgaben).toBe(0)
    const daten = { id: buchung.id, betreff: 'Seile', betrag: 1899, umsatzsteuer: 19, datum: heute(), postenId, zahlweg: 'AUSGELEGT' as const }
    await admin.finanzen.auslageBuchen(daten)
    expect((await istVon('Fahrtkosten Helfende')).istAusgaben).toBe(1899)
    expect(sendMail).toHaveBeenCalledTimes(1)
    await expect(admin.finanzen.auslageBuchen(daten)).rejects.toMatchObject(ungueltig)

    await expect(admin.finanzen.iban({ id: buchung.id })).resolves.toMatchObject({ iban })
    expect(await prisma.activity.count({ where: { subjectId: veranstaltungId, description: 'Kontonummer zu „Seile“ angesehen' } })).toBe(1)
  })

  it('ausgezahlt wird jeder Betrag nur einmal', async () => {
    const { buchung } = await reicheEin()
    await admin.finanzen.auslageBuchen({
      id: buchung.id,
      betreff: 'Seile',
      betrag: 1999,
      umsatzsteuer: null,
      datum: heute(),
      postenId: await posten('T-Shirts'),
      zahlweg: 'AUSGELEGT',
    })
    const auszahlung = { veranstaltungId, buchungIds: [buchung.id], ausfuehrenAm: heute(), verwendungszweck: 'Auslagen' }
    await expect(admin.finanzen.auszahlen(auszahlung)).rejects.toMatchObject(ungueltig)
    await admin.finanzen.kontoPatch({ veranstaltungId, inhaber: 'Musterverband', iban })
    const versuche = await Promise.allSettled([admin.finanzen.auszahlen(auszahlung), admin.finanzen.auszahlen(auszahlung)])
    expect(versuche.map(({ status }) => status).sort()).toEqual(['fulfilled', 'rejected'])
    const { id } = await prisma.auszahlung.findFirstOrThrow({ where: { veranstaltungId } })
    expect((await admin.finanzen.sepa({ id })).xml).toContain('<CtrlSum>19.99</CtrlSum>')
    await expect(admin.finanzen.gegenbuchung({ id: buchung.id })).rejects.toMatchObject(ungueltig)
  })
})

describe('Kasse und Kiosk', () => {
  const bar = async (betreff: string, betrag: number, richtung: 'AUSGABE' | 'EINNAHME') =>
    admin.finanzen.buchungCreate({
      veranstaltungId,
      richtung,
      betreff,
      gegenueber: 'Laden',
      betrag,
      umsatzsteuer: null,
      datum: heute(),
      postenId: await posten('T-Shirts'),
      zahlweg: 'KASSE',
    })

  it('das Kassenbuch zählt lückenlos, eine Gegenbuchung lässt die alte Zeile stehen', async () => {
    await admin.finanzen.kassePatch({ veranstaltungId, anfang: 20_000, anfangAm: heute(), verantwortlich: 'Jo' })
    const { id } = await bar('Klebeband', 500, 'AUSGABE')
    await Promise.all([bar('Spende', 1000, 'EINNAHME'), bar('Farbe', 700, 'AUSGABE')])
    await admin.finanzen.gegenbuchung({ id })
    await expect(admin.finanzen.gegenbuchung({ id })).rejects.toMatchObject(ungueltig)
    const { zeilen } = await admin.finanzen.kasse({ veranstaltungId })
    expect(zeilen.map(({ kassennummer }) => kassennummer)).toEqual([1, 2, 3, 4])
    expect(zeilen.at(-1)).toMatchObject({ betreff: 'Gegenbuchung: Klebeband', betrag: -500, richtung: 'AUSGABE' })
    await expect(
      admin.finanzen.kassePatch({ veranstaltungId, anfang: 1, anfangAm: null, verantwortlich: '' })
    ).rejects.toMatchObject(ungueltig)
  })

  it('eine Zählung bucht die Differenz und braucht zwei Personen', async () => {
    await admin.finanzen.kassePatch({ veranstaltungId, anfang: 10_000, anfangAm: null, verantwortlich: '' })
    const zaehlung = { veranstaltungId, datum: heute(), stueck: { 5000: 1, 2000: 2 }, soll: 10_000, gezaehltVon: 'Jo', geprueftVon: 'Mika' }
    await expect(admin.finanzen.kasseZaehlen({ ...zaehlung, geprueftVon: 'jo' })).rejects.toMatchObject(ungueltig)
    await expect(admin.finanzen.kasseZaehlen({ ...zaehlung, soll: 9000 })).rejects.toMatchObject({ code: 'CONFLICT' })
    await expect(admin.finanzen.kasseZaehlen({ ...zaehlung, stueck: { 7: 1 } })).rejects.toMatchObject(ungueltig)
    await admin.finanzen.kasseZaehlen(zaehlung)
    expect(await istVon('Kassendifferenzen')).toMatchObject({ istAusgaben: 1000 })
  })

  it('jeder Tag im Kiosk wird einmal abgeschlossen und lässt sich zurücknehmen', async () => {
    const kiosk = await mitRolle('Kiosk')
    const tag = { veranstaltungId, datum: heute(), stueck: { 5000: 2 }, ausKasse: 500, wechselgeld: 5000, gezaehltMit: 'Mika' }
    await expect(crew.finanzen.kioskAbschliessen(tag)).rejects.toMatchObject({ code: 'FORBIDDEN' })
    const versuche = await Promise.allSettled([kiosk.finanzen.kioskAbschliessen(tag), kiosk.finanzen.kioskAbschliessen(tag)])
    expect(versuche.map(({ status }) => status).sort()).toEqual(['fulfilled', 'rejected'])
    expect(await istVon('Kiosk')).toMatchObject({ istEinnahmen: 5500 })
    const { abschluesse } = await kiosk.finanzen.kiosk({ veranstaltungId })
    await kiosk.finanzen.kioskAbschlussZuruecknehmen({ veranstaltungId, id: abschluesse[0]!.id })
    expect(await istVon('Kiosk')).toMatchObject({ istEinnahmen: 0 })
    await kiosk.finanzen.kioskAbschliessen(tag)
  })
})

describe('Abrechnungslauf', () => {
  let id: string

  beforeEach(async () => {
    await prisma.anmeldung.updateMany({
      where: { id: { in: [world.eigene.anmeldung.id, world.fremde.anmeldung.id] } },
      data: { status: 'BESTAETIGT' },
    })
    ;({ id } = await admin.abrechnung.anlegen({ veranstaltungId }))
  })

  const ergebnis = async (laufId: string) =>
    (await admin.abrechnung.list({ veranstaltungId })).laeufe.find((lauf) => lauf.id === laufId)!.betrag

  it('ist nach dem Festschreiben unveränderlich', async () => {
    const betrag = await ergebnis(id)
    expect(betrag).toBeGreaterThan(0)
    await expect(admin.abrechnung.festschreiben({ id, betrag: betrag + 1 })).rejects.toMatchObject({ code: 'CONFLICT' })
    await admin.abrechnung.festschreiben({ id, betrag })

    const { anmeldung } = world.eigene
    const versuche = [
      admin.abrechnung.festschreiben({ id, betrag }),
      admin.abrechnung.verwerfen({ id }),
      admin.abrechnung.betragPatch({ id, anmeldungId: anmeldung.id, betrag: 1, begruendung: 'Test' }),
      admin.abrechnung.angabenPatch({
        id,
        empfaenger: 'GLIEDERUNG',
        rechnungsdatum: heute(),
        zahlungsziel: 1,
        buchhaltungskonto: '',
        kostenstelle: '',
      }),
    ]
    for (const versuch of versuche) await expect(versuch).rejects.toMatchObject(ungueltig)
    // Spätere Änderungen an der Anmeldung landen im nächsten Lauf
    await prisma.anmeldung.update({ where: { id: anmeldung.id }, data: { beitragAbweichend: 1 } })
    expect(await ergebnis(id)).toBe(betrag)
  })

  it('der nächste Lauf enthält nur, was sich seitdem geändert hat', async () => {
    await admin.abrechnung.festschreiben({ id, betrag: await ergebnis(id) })
    const { id: zweiter } = await admin.abrechnung.anlegen({ veranstaltungId })
    expect(await ergebnis(zweiter)).toBe(0)
    await expect(admin.abrechnung.festschreiben({ id: zweiter, betrag: 0 })).rejects.toMatchObject(ungueltig)
    await expect(admin.abrechnung.anlegen({ veranstaltungId })).rejects.toMatchObject(ungueltig)

    const { anmeldung } = world.eigene
    await admin.abrechnung.betragPatch({ id: zweiter, anmeldungId: anmeldung.id, betrag: 4000, begruendung: 'Geschwister' })
    expect((await admin.abrechnung.get({ id: zweiter })).positionen).toMatchObject([
      { anmeldungId: anmeldung.id, art: 'KORREKTUR', beitrag: -1000, begruendung: 'Geschwister' },
    ])
  })

  it('festschreiben braucht ein eigenes Recht', async () => {
    const betrag = await ergebnis(id)
    const { rechte } = await prisma.rolle.findFirstOrThrow({ where: { name: 'Finanzen' } })
    const rolle = await prisma.rolle.create({
      data: {
        name: `Belege ${randomUUID()}`,
        beschreibung: '',
        geltung: 'VERANSTALTUNG',
        rechte: rechte.filter((recht) => recht !== 'finanzen.festschreiben'),
      },
    })
    const caller = await mitRolle(rolle.name)
    await expect(caller.abrechnung.festschreiben({ id, betrag })).rejects.toMatchObject({ code: 'FORBIDDEN' })
    await expect(caller.abrechnung.get({ id })).resolves.toMatchObject({ nummer: 1, stand: 'ENTWURF' })
  })
})
