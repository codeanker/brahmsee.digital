import { describe, expect, it } from 'vitest'

import { leseEuro, schreibeEuro } from './leseEuro'

describe('leseEuro', () => {
  it.each([
    ['12', 1200],
    ['12,5', 1250],
    ['12.50', 1250],
    ['1.234', 123_400],
    ['1.234,56 €', 123_456],
    ['1.234.567', 123_456_700],
    [',99', 99],
    ['0,07', 7],
    ['', null],
    ['-5', null],
    ['12,3,4', null],
    ['abc', null],
  ])('%s', (text, cent) => expect(leseEuro(text)).toBe(cent))

  it('liest, was es selbst geschrieben hat', () => {
    for (const cent of [0, 5, 99, 1000, 123_456]) expect(leseEuro(schreibeEuro(cent))).toBe(cent)
  })
})
