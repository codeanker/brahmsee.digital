import { dayjs } from '@codeanker/helpers'
import { describe, expect, it } from 'vitest'

import { daSeitText, gruppieren, uhrzeit, type Person } from './anwesenheit'

const person = (gruppe: string, daSeit: Date | null = null) =>
  ({ gruppe: { id: gruppe, name: gruppe }, daSeit }) as Person

describe('Anwesenheit', () => {
  it('gruppiert nach Gliederung, die Crew steht am Ende', () => {
    const gruppen = gruppieren([person('CREW'), person('Preetz', new Date()), person('Husum'), person('Preetz')])
    expect(gruppen.map(({ name, da, personen }) => [name, da, personen.length])).toEqual([
      ['Husum', 0, 1],
      ['Preetz', 1, 2],
      ['CREW', 0, 1],
    ])
  })

  it('kürzt volle Stunden', () => {
    expect(uhrzeit('18:00')).toBe('18 Uhr')
    expect(uhrzeit('08:30')).toBe('8:30 Uhr')
  })

  it('nennt das Datum nur an einem anderen Tag', () => {
    const daSeit = new Date(2027, 4, 14, 16, 48)
    expect(daSeitText(daSeit, dayjs(daSeit))).toBe('16:48')
    expect(daSeitText(daSeit, dayjs(daSeit).add(1, 'day'))).toMatch(/^14\. \S+, 16:48$/)
  })
})
