import { describe, expect, it } from 'vitest'

import { abgabefrist, erstattung, rechneFahrt, rechneStaffel, satzAm } from './rechnen.js'

const stufen = [
  { bis: 300, betrag: 15 },
  { bis: null, betrag: 10 },
  { bis: 100, betrag: 20 },
]
const satz = { stufen, jeHinUndRueck: true, festerBetrag: false, materialJeKm: 30 }

describe('Staffel', () => {
  it.each([
    [80, 16_00],
    [100, 20_00],
    [101, 20_15],
    [160, 29_00],
    [300, 50_00],
    [340, 54_00],
    [0, 0],
  ])('erstattet für %i km', (km, betrag) => {
    expect(erstattung(rechneStaffel(stufen, km))).toBe(betrag)
  })

  it('zeigt den Rechenweg', () => {
    expect(rechneStaffel(stufen, 160)).toEqual([
      { km: 100, satz: 20, betrag: 20_00 },
      { km: 60, satz: 15, betrag: 9_00 },
    ])
  })

  it('nimmt bei festen Beträgen nur eine Stufe', () => {
    const fest = [
      { bis: 100, betrag: 15_00 },
      { bis: null, betrag: 40_00 },
    ]
    expect(rechneStaffel(fest, 100, true)).toEqual([{ km: 100, satz: 15_00, betrag: 15_00 }])
    expect(rechneStaffel(fest, 101, true)).toEqual([{ km: 101, satz: 40_00, betrag: 40_00 }])
  })
})

describe('Fahrt', () => {
  it('zählt Hin- und Rückfahrt zusammen oder jede für sich', () => {
    expect(erstattung(rechneFahrt({ km: 80, richtungen: 2 }, satz, false))).toBe(29_00)
    expect(erstattung(rechneFahrt({ km: 80, richtungen: 2 }, { ...satz, jeHinUndRueck: false }, false))).toBe(32_00)
    expect(erstattung(rechneFahrt({ km: 80, richtungen: 1 }, satz, false))).toBe(16_00)
  })

  it('nimmt für Material den festen Satz je Kilometer', () => {
    expect(rechneFahrt({ km: 144, richtungen: 2 }, satz, true)).toEqual([{ km: 288, satz: 30, betrag: 86_40 }])
  })
})

it('legt die Frist nach der Regel fest', () => {
  expect(abgabefrist(new Date('2027-05-17'), 'FOLGEMONAT')).toEqual(new Date('2027-06-15'))
  expect(abgabefrist(new Date('2027-12-30'), 'FOLGEMONAT')).toEqual(new Date('2028-01-15'))
  expect(abgabefrist(new Date('2027-05-17'), 'VIER_WOCHEN')).toEqual(new Date('2027-06-14'))
  expect(abgabefrist(new Date('2027-05-17'), 'KEINE')).toBeNull()
})

it('nimmt die Fassung, die am Tag der Fahrt gilt', () => {
  const alt = { gueltigAb: new Date('2020-01-01') }
  const neu = { gueltigAb: new Date('2027-01-01') }
  expect(satzAm([neu, alt], new Date('2026-12-31'))).toBe(alt)
  expect(satzAm([alt, neu], new Date('2027-01-01'))).toBe(neu)
  expect(satzAm([neu], new Date('2026-01-01'))).toBeUndefined()
})
