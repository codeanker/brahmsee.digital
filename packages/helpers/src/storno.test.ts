import { describe, expect, it } from 'vitest'

import { stornoBetrag, stornoWert, stornoZeitraum, tageVorher } from './storno.js'

const regeln = {
  stornoEinheit: 'PROZENT' as const,
  stornoStufen: [
    { tage: 1, wert: 80 },
    { tage: 31, wert: 0 },
    { tage: 8, wert: 50 },
    { tage: 15, wert: 10 },
  ],
  stornoNachBeginn: 100,
}

describe('Storno', () => {
  it('zählt ganze Kalendertage', () => {
    expect(tageVorher(new Date(2027, 4, 14), new Date(2027, 4, 2, 23, 59))).toBe(12)
    expect(tageVorher(new Date(2027, 4, 14), new Date(2027, 4, 15))).toBe(-1)
  })

  it.each([
    [60, 0],
    [31, 0],
    [30, 10],
    [15, 10],
    [14, 50],
    [8, 50],
    [7, 80],
    [1, 80],
    [0, 100],
    [-3, 100],
  ])('%i Tage vorher gelten %i Prozent', (tage, prozent) => {
    expect(stornoWert(regeln, tage)).toBe(prozent)
  })

  it.each([
    [40, 'Mindestens 31 Tage vorher'],
    [12, '14 bis 8 Tage vorher'],
    [1, '7 bis 1 Tage vorher'],
    [0, 'Weniger als 1 Tag vorher'],
  ])('nennt bei %i Tagen den Zeitraum der Stufe', (tage, text) => {
    expect(stornoZeitraum(regeln, tage)).toBe(text)
  })

  it('rechnet in ganzen Cent und nie mehr als den Beitrag', () => {
    expect(stornoBetrag(9800, 'PROZENT', 50)).toBe(4900)
    expect(stornoBetrag(6533, 'PROZENT', 10)).toBe(653)
    expect(stornoBetrag(5000, 'BETRAG', 6000)).toBe(5000)
  })
})
