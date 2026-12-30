import { describe, expect, it } from 'vitest'

import { fortlaufendeNamen, naechsteZeltnummer } from './namen.js'

describe('Namen der Räume', () => {
  it('zählt eine Nummer am Ende weiter', () => {
    expect(fortlaufendeNamen('Zimmer 109', 3)).toEqual(['Zimmer 109', 'Zimmer 110', 'Zimmer 111'])
  })
  it('hängt ohne Nummer eine an', () => {
    expect(fortlaufendeNamen('Hütte', 2)).toEqual(['Hütte 1', 'Hütte 2'])
    expect(fortlaufendeNamen(' Kaminzimmer ', 1)).toEqual(['Kaminzimmer'])
  })
  it('setzt die Zelte hinter das höchste fort', () => {
    expect(naechsteZeltnummer([])).toBe(1)
    expect(naechsteZeltnummer(['Zelt 2', 'Zelt 12', 'Zimmer 40'])).toBe(13)
  })
})
