import { describe, expect, it } from 'vitest'

import { getMahlzeiten } from '../veranstaltung/mahlzeiten.js'
import {
  mahlzeitenNachWechsel,
  naechteVon,
  verteileBetten,
  vonHandGeaendert,
  vorbelegteMahlzeiten,
  vorOrt,
} from './aufenthalt.js'

const am = (tag: number) => new Date(`2027-05-${tag}`)
const mahlzeiten = getMahlzeiten(am(12), am(17), ['FRUEHSTUECK', 'MITTAGESSEN', 'ABENDESSEN']).map((mahlzeit) => ({
  ...mahlzeit,
  id: `${mahlzeit.type} ${mahlzeit.date.getUTCDate()}`,
}))
const aufenthalt = (von: number, bis: number) => ({
  anreise: am(von),
  abreise: am(bis),
  naechte: naechteVon(am(von), am(bis)),
})

describe('vorOrt', () => {
  it('leitet An- und Abreise aus den Nächten ab', () => {
    expect(vorOrt({ anreise: null, abreise: null, naechte: [am(15), am(14)] })).toEqual({ von: am(14), bis: am(16) })
  })
  it('kennt ohne Angaben keinen Zeitraum', () => {
    expect(vorOrt({ anreise: null, abreise: null, naechte: [] })).toBeNull()
  })
})

describe('vorbelegteMahlzeiten', () => {
  it('reicht vom Abendessen am Anreisetag bis zum Frühstück am Abreisetag', () => {
    expect(vorbelegteMahlzeiten(mahlzeiten, aufenthalt(14, 15))).toEqual(['ABENDESSEN 14', 'FRUEHSTUECK 15'])
    expect(vorbelegteMahlzeiten(mahlzeiten, aufenthalt(14, 16))).toEqual([
      'ABENDESSEN 14',
      'FRUEHSTUECK 15',
      'MITTAGESSEN 15',
      'ABENDESSEN 15',
      'FRUEHSTUECK 16',
    ])
  })
  it('enthält nur das Mittagessen, wenn jemand tagsüber hilft', () => {
    const tagsueber = { anreise: am(14), abreise: am(15), naechte: [] }
    expect(vorbelegteMahlzeiten(mahlzeiten, tagsueber)).toEqual(['MITTAGESSEN 14', 'MITTAGESSEN 15'])
  })
})

describe('mahlzeitenNachWechsel', () => {
  const gewaehlt = ['MITTAGESSEN 14', 'ABENDESSEN 14']

  it('erkennt Änderungen von Hand', () => {
    expect(vonHandGeaendert(mahlzeiten, aufenthalt(14, 15), gewaehlt)).toEqual(['MITTAGESSEN 14', 'FRUEHSTUECK 15'])
  })
  it('behält sie im neuen Zeitraum', () => {
    const nachher = aufenthalt(14, 16)
    expect(mahlzeitenNachWechsel(mahlzeiten, { vorher: aufenthalt(14, 15), nachher, gewaehlt })).toEqual([
      'MITTAGESSEN 14',
      'ABENDESSEN 14',
      'MITTAGESSEN 15',
      'ABENDESSEN 15',
      'FRUEHSTUECK 16',
    ])
  })
  it('verwirft sie an Tagen, an denen die Person nicht mehr da ist', () => {
    const nachher = aufenthalt(16, 17)
    expect(mahlzeitenNachWechsel(mahlzeiten, { vorher: aufenthalt(14, 15), nachher, gewaehlt })).toEqual([
      'ABENDESSEN 16',
      'FRUEHSTUECK 17',
    ])
  })
})

describe('verteileBetten', () => {
  const person = (id: string, von: number, bis: number, bett: number | null = null) => ({
    id,
    bett,
    naechte: naechteVon(am(von), am(bis)),
  })
  const ids = (betten: { id: string }[][]) => betten.map((bett) => bett.map(({ id }) => id))

  it('vergibt ein Bett nacheinander, wenn sich die Nächte nicht überschneiden', () => {
    const { betten, ohneBett } = verteileBetten(1, [person('spät', 14, 16), person('früh', 12, 14)])
    expect(ids(betten)).toEqual([['früh', 'spät']])
    expect(ohneBett).toEqual([])
  })
  it('legt feste Betten zuerst und zeigt, wer keins bekommt', () => {
    const personen = [person('a', 12, 17), person('b', 14, 16, 1), person('c', 15, 16)]
    const { betten, ohneBett } = verteileBetten(2, personen)
    expect(ids(betten)).toEqual([['b'], ['a']])
    expect(ohneBett.map(({ id }) => id)).toEqual(['c'])
  })
  it('sucht ein anderes Bett, wenn das feste doppelt vergeben ist oder nicht mehr existiert', () => {
    const { betten } = verteileBetten(2, [person('a', 12, 17, 1), person('b', 14, 16, 1), person('c', 12, 13, 9)])
    expect(ids(betten)).toEqual([['a'], ['c', 'b']])
  })
  it('lässt weg, wer nicht übernachtet', () => {
    expect(verteileBetten(1, [person('a', 14, 14)])).toEqual({ betten: [[]], ohneBett: [] })
  })
})
