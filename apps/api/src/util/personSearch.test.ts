import { describe, expect, it } from 'vitest'

import { ageRangeToBirthday } from './personSearch.js'

describe('ageRangeToBirthday', () => {
  const heute = new Date(2027, 4, 14)

  it('schließt den Geburtstag am Stichtag ein', () => {
    expect(ageRangeToBirthday([6, 13], heute)).toEqual({
      lte: new Date('2021-05-14'),
      gt: new Date('2013-05-14'),
    })
  })

  it('lässt offene Grenzen weg', () => {
    expect(ageRangeToBirthday([null, null], heute)).toEqual({ lte: undefined, gt: undefined })
  })
})
