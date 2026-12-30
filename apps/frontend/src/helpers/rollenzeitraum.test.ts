import { describe, expect, it } from 'vitest'

import { alsTag, rollenzeitraum } from './rollenzeitraum'

const tag = (text: string) => new Date(text)

describe('rollenzeitraum', () => {
  it.each([
    [null, null, 'unbefristet'],
    [null, tag('2027-06-30'), 'bis 30.06.2027'],
    [tag('2027-02-01'), null, 'ab 01.02.2027'],
    [tag('2027-05-14'), tag('2027-05-17'), '14.05. bis 17.05.2027'],
    [tag('2026-12-01'), tag('2027-05-17'), '01.12.2026 bis 17.05.2027'],
  ])('%s bis %s', (von, bis, text) => {
    expect(rollenzeitraum({ von, bis })).toBe(text)
  })
})

describe('alsTag', () => {
  it('behält den gewählten Tag auch kurz nach Mitternacht', () => {
    expect(alsTag(new Date(2027, 5, 30, 0, 30))).toEqual(tag('2027-06-30'))
    expect(alsTag(null)).toBeNull()
  })
})
