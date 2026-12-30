import { describe, expect, it } from 'vitest'

import { uhrzeitLesen } from './uhrzeit'

describe('uhrzeitLesen', () => {
  it.each([
    ['9', '09:00'],
    ['930', '09:30'],
    ['1405', '14:05'],
    ['9.30', '09:30'],
    ['14:00', '14:00'],
    [' 0:05 ', '00:05'],
  ])('macht aus %s die Uhrzeit %s', (eingabe, erwartet) => expect(uhrzeitLesen(eingabe)).toBe(erwartet))

  it.each(['', '24:00', '12:60', '2 PM', 'abc'])('lehnt %s ab', (eingabe) => expect(uhrzeitLesen(eingabe)).toBeUndefined())
})
