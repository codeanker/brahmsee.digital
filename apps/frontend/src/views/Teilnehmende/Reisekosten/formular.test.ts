import { describe, expect, it } from 'vitest'

import {
  alsAutoEingabe,
  alsBelegEingabe,
  erstattungJeFahrt,
  fahrtZumTermin,
  neueAutofahrt,
  ortAus,
  rechenweg,
  summe,
  vorgeseheneFahrten,
  type Formular,
  type Satz,
} from './formular'

const satz = {
  id: 's',
  gueltigAb: new Date('2027-01-01'),
  beispiel: false,
  stufen: [
    { bis: 100, betrag: 20 },
    { bis: null, betrag: 15 },
  ],
  jeHinUndRueck: true,
  festerBetrag: false,
  materialJeKm: 30,
  strecke: 'SCHNELLSTE',
  abweichungErlaubt: true,
  startVorschlagen: true,
  belegPflicht: true,
  frist: 'KEINE',
  mitfahrendeAbfragen: true,
} as unknown as Satz

const start = { text: 'Osterende 4, 25813 Husum', ort: 'Husum', lat: 54.4, lon: 9 }
const ziel = { text: 'Waldheim', ort: 'Langwedel', lat: 54.2, lon: 9.9 }
const mai = (tag: number) => new Date(2027, 4, tag, 12)
const vorlage = { start, ziel, hinfahrtAm: null, rueckfahrtAm: null, termine: [] } as Formular['vorlage']

describe('Reisekostenformular', () => {
  const fahrt = neueAutofahrt({ hinAm: mai(12), rueckAm: mai(17), kmBerechnet: 80 })

  it('rechnet hin und zurück über die Staffel', () => {
    expect(rechenweg([fahrt], { saetze: [satz], material: false })).toEqual([
      { km: 100, satz: 20, betrag: 2000 },
      { km: 60, satz: 15, betrag: 900 },
    ])
  })

  it('rechnet Materialtransport mit festem Satz und fasst Fahrten zusammen', () => {
    expect(rechenweg([fahrt, fahrt], { saetze: [satz], material: true })).toEqual([{ km: 320, satz: 30, betrag: 9600 }])
  })

  it('zählt ohne Rückfahrt nur eine Richtung', () => {
    expect(summe([{ ...fahrt, zurueck: false }], { saetze: [satz], material: true })).toBe(2400)
  })

  it('teilt den Betrag auf beide Richtungen auf, ohne einen Cent zu verlieren', () => {
    const ungerade = { ...fahrt, kmBerechnet: 101, hinAm: mai(12) }
    const formular = { saetze: [{ ...satz, stufen: [{ bis: null, betrag: 15.5 }] }], material: false }
    const [hin, rueck] = erstattungJeFahrt(ungerade, formular)
    expect(hin + rueck).toBe(summe([ungerade], formular))
    expect(erstattungJeFahrt({ ...fahrt, zurueck: false }, formular)[1]).toBe(0)
  })

  it('nimmt vor der ersten Fassung den ältesten Satz', () => {
    const frueh = { ...fahrt, hinAm: new Date(2026, 10, 1, 12), zurueck: false }
    expect(summe([frueh], { saetze: [satz], material: true })).toBe(2400)
  })

  it('schickt eigene Kilometer nur, wenn sie gelten', () => {
    const eigene = { ...fahrt, km: 95, abweichung: 'Umleitung' }
    expect(alsAutoEingabe(eigene)).toMatchObject({ km: null, abweichung: null })
    expect(alsAutoEingabe({ ...eigene, eigeneKm: true })).toMatchObject({ km: 95, abweichung: 'Umleitung' })
    expect(alsAutoEingabe({ ...eigene, kmBerechnet: null })).toMatchObject({ km: 95, abweichung: null })
  })

  it('schickt Tage ohne Uhrzeit und keine Rückfahrt, wenn es keine gibt', () => {
    expect(alsAutoEingabe({ ...fahrt, zurueck: false })).toMatchObject({ hinAm: new Date('2027-05-12'), rueckAm: null })
  })

  it('macht aus einem Bahnbeleg eine Fahrt ohne Kilometer', () => {
    const datei = { url: null, pdf: true, name: null, groesse: null }
    const eingabe = alsBelegEingabe({
      schluessel: 'a',
      beleg: { id: 'b', datei },
      betrag: 4680,
      tag: mai(12),
      zweck: null,
      von: 'Hamburg Hbf',
      nach: 'Nortorf',
    })
    expect(eingabe).toMatchObject({ betrag: 4680, belegId: 'b', km: null, hinAm: new Date('2027-05-12') })
    expect(eingabe.orte.map(({ ort }) => ort)).toEqual(['Hamburg Hbf', 'Nortorf'])
  })
})

describe('Vorgesehene Fahrten', () => {
  const [hin, rueck] = [new Date('2027-05-12'), new Date('2027-05-17')]

  it('übernimmt Hin- und Rückfahrt', () => {
    const [fahrt] = vorgeseheneFahrten({ ...vorlage, hinfahrtAm: hin, rueckfahrtAm: rueck })
    expect(fahrt).toMatchObject({ zurueck: true, orte: [start, ziel] })
    expect(alsAutoEingabe(fahrt)).toMatchObject({ hinAm: hin, rueckAm: rueck })
  })

  it('beginnt am Veranstaltungsort, wenn nur die Rückfahrt vorgesehen ist', () => {
    const [fahrt] = vorgeseheneFahrten({ ...vorlage, rueckfahrtAm: rueck })
    expect(fahrt).toMatchObject({ zurueck: false, orte: [ziel, start] })
    expect(alsAutoEingabe(fahrt)).toMatchObject({ hinAm: rueck, rueckAm: null })
  })

  it('beginnt mit dem Termin, wenn es keine Fahrt zur Veranstaltung gibt', () => {
    const termin = { name: 'Vorbereitungstreffen', datum: new Date('2027-03-06') }
    const [fahrt] = vorgeseheneFahrten({ ...vorlage, termine: [termin] })
    expect(alsAutoEingabe(fahrt)).toEqual(alsAutoEingabe(fahrtZumTermin(vorlage, termin)))
    expect(fahrt.hinZweck).toBe('Vorbereitungstreffen')
  })
})

it.each([
  ['Süderstraße 12, 23769 Fehmarn', 'Fehmarn'],
  ['Waldheim am Brahmsee', 'Waldheim am Brahmsee'],
])('findet den Ort in „%s“', (text, ort) => expect(ortAus(text)).toBe(ort))
