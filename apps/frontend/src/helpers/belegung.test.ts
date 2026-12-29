import { describe, expect, it } from 'vitest'
import { belegungInProzent } from './belegung'

describe('belegungInProzent', () => {
  it('rundet auf ganze Prozent', () => {
    expect(belegungInProzent(24, 25)).toBe(96)
    expect(belegungInProzent(1, 3)).toBe(33)
  })

  it('liefert 0, wenn es keine Plätze gibt', () => {
    expect(belegungInProzent(5, 0)).toBe(0)
  })
})
