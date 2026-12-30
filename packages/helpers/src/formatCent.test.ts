import { describe, expect, it } from 'vitest'

import { formatCent } from './formatCent.js'

/** Zwischen Zahl und Währung steht ein geschütztes Leerzeichen */
const text = (...args: Parameters<typeof formatCent>) => formatCent(...args).replaceAll('\u00A0', ' ')

describe('formatCent', () => {
  it('schreibt Cent als Euro', () => {
    expect(text(0)).toBe('0,00 €')
    expect(text(5)).toBe('0,05 €')
    expect(text(123456)).toBe('1.234,56 €')
    expect(text(-140)).toBe('−1,40 €')
  })
  it('rundet auf ganze Euro', () => {
    expect(text(-784_990, { ganz: true })).toBe('−7.850 €')
    expect(text(-40, { ganz: true })).toBe('0 €')
  })
  it('zeigt auf Wunsch das Plus', () => {
    expect(text(9800, { vorzeichen: true })).toBe('+98,00 €')
    expect(text(0, { vorzeichen: true })).toBe('0,00 €')
  })
})
