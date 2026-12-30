import { describe, expect, it } from 'vitest'

import { formatZeitraum } from './formatZeitraum'

describe('formatZeitraum', () => {
  it.each([
    ['2027-05-14', '2027-05-17', '14. bis 17. Mai 2027'],
    ['2027-04-30', '2027-05-03', '30. April bis 3. Mai 2027'],
    ['2026-12-30', '2027-01-02', '30. Dezember 2026 bis 2. Januar 2027'],
    ['2027-11-20', '2027-11-20', '20. November 2027'],
  ])('%s bis %s', (beginn, ende, text) => {
    expect(formatZeitraum(new Date(beginn), new Date(ende))).toBe(text)
  })
})
