import { describe, expect, it } from 'vitest'

import { gleicheAb, type Abgleich } from './regeln.js'

const tag = (datum: string) => new Date(datum)
const fahrt = {
  hinAm: tag('2027-05-12'),
  rueckAm: tag('2027-05-17'),
  km: 144,
  kmBerechnet: 144,
  abweichung: null,
  mitfahrende: null,
  betrag: 8640,
  hatBeleg: false,
}
const abrechnung: Abgleich = {
  art: 'AUTO',
  person: 'Hinnerk Muster',
  freigegebenVon: 'Gabi Musterfrau',
  freigegebenAm: tag('2027-05-20'),
  material: true,
  transportiert: 'Zelte',
  vorOrt: { von: tag('2027-05-12'), bis: tag('2027-05-17') },
  eingereichtAm: tag('2027-05-24'),
  abgabeBis: tag('2027-06-15'),
  fahrten: [fahrt],
  andere: [],
}
const auffaellig = (daten: Partial<Abgleich>) =>
  gleicheAb({ ...abrechnung, ...daten })
    .filter(({ ok }) => !ok)
    .map(({ titel }) => titel)

describe('Abgleich mit den Regeln', () => {
  it('findet nichts, wenn alles passt', () => {
    expect(auffaellig({})).toEqual([])
  })

  it('markiert geänderte und von Hand eingetragene Kilometer', () => {
    expect(auffaellig({ fahrten: [{ ...fahrt, km: 160, abweichung: 'Sperrung' }] })).toEqual(['Kilometer weichen von der Berechnung ab'])
    expect(auffaellig({ fahrten: [{ ...fahrt, kmBerechnet: null }] })).toEqual(['Kilometer von Hand eingetragen'])
  })

  it('markiert Fahrten außerhalb der gemeldeten Zeit, ein Tag Spielraum bleibt', () => {
    expect(auffaellig({ fahrten: [{ ...fahrt, rueckAm: tag('2027-05-18') }] })).toEqual([])
    expect(auffaellig({ fahrten: [{ ...fahrt, rueckAm: tag('2027-05-20') }] })).toEqual(['Fahrt außerhalb der gemeldeten Zeit'])
    expect(auffaellig({ vorOrt: null })).toEqual(['In der Crew ohne Zeitraum'])
  })

  it('markiert zu späte Abgaben, der letzte Tag zählt noch', () => {
    expect(auffaellig({ eingereichtAm: tag('2027-06-15T20:00:00Z') })).toEqual([])
    expect(auffaellig({ eingereichtAm: tag('2027-06-17') })).toEqual(['Nach der Frist eingereicht'])
  })

  it('findet doppelte Abrechnungen in beide Richtungen, aber nur am selben Tag', () => {
    const jule = { name: 'Jule Harmsen', tage: [tag('2027-05-12')], mitfahrende: [] }
    const mitJule = [{ ...fahrt, mitfahrende: 'jule harmsen' }]
    expect(auffaellig({ fahrten: mitJule, andere: [jule] })).toEqual(['Fahrt vielleicht doppelt abgerechnet'])
    expect(auffaellig({ fahrten: mitJule, andere: [{ ...jule, tage: [tag('2027-05-13')] }] })).toEqual([])
    expect(auffaellig({ andere: [{ ...jule, mitfahrende: ['Hinnerk Muster'] }] })).toEqual(['Fahrt vielleicht doppelt abgerechnet'])
  })

  it('verlangt bei der Bahn einen Beleg', () => {
    expect(auffaellig({ art: 'BAHN' })).toEqual(['Beleg fehlt'])
    expect(auffaellig({ art: 'BAHN', fahrten: [{ ...fahrt, hatBeleg: true }] })).toEqual([])
  })
})
