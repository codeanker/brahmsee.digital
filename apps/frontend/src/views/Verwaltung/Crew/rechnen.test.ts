import { describe, expect, it } from 'vitest'

import { abschnitte, freieBetten, gezogen, neuerZeitraum, type Person } from './rechnen'

const am = (tag: number) => new Date(`2027-05-${tag}`)
const alle = [12, 13, 14, 15, 16].map(am)
const naechte = (...tage: number[]) => tage.map(am)

describe('abschnitte', () => {
  it('teilt Übernachtungen mit Lücke in mehrere Balken', () => {
    expect(abschnitte(alle, naechte(12, 13, 15))).toEqual([
      { start: 0, laenge: 2 },
      { start: 3, laenge: 1 },
    ])
  })
})

describe('gezogen', () => {
  const balken = { start: 1, laenge: 2 }
  it('verlängert und verkürzt an beiden Enden', () => {
    expect(gezogen(alle, naechte(13, 14), balken, 'ende', 4)).toEqual(naechte(13, 14, 15, 16))
    expect(gezogen(alle, naechte(13, 14), balken, 'anfang', 2)).toEqual(naechte(14))
  })
  it('lässt eine Nacht übrig und andere Balken unverändert', () => {
    expect(gezogen(alle, naechte(13, 14, 16), balken, 'ende', 0)).toEqual(naechte(13, 16))
  })
})

describe('neuerZeitraum', () => {
  const person = { anreise: am(12), abreise: am(15), naechte: naechte(13, 14) } as Person
  it('verschiebt nur das Ende, das sich geändert hat', () => {
    expect(neuerZeitraum(person, naechte(13, 14, 15))).toMatchObject({ anreise: am(12), abreise: am(16) })
    expect(neuerZeitraum(person, naechte(14))).toMatchObject({ anreise: am(14), abreise: am(15) })
  })
})

it('zählt freie Betten je Nacht', () => {
  const raum = { id: 'r', name: 'Zimmer 1', betten: 1, ausschreibungIds: [] }
  const personen = [
    { raumId: 'r', naechte: naechte(12, 13) },
    { raumId: 'r', naechte: naechte(13) },
    { raumId: 'x', naechte: naechte(12) },
  ] as Person[]
  expect(naechte(12, 13, 14).map((nacht) => freieBetten(raum, personen, nacht))).toEqual([0, -1, 1])
})
