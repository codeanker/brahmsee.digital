import { describe, expect, test } from 'vitest'

import { hervorheben } from './hervorheben'

describe('hervorheben', () => {
  test('markiert die Fundstelle ohne Rücksicht auf Groß- und Kleinschreibung', () => {
    expect(hervorheben('Mila Petersen', 'peter')).toEqual([
      { text: 'Mila ', markiert: false },
      { text: 'Peter', markiert: true },
      { text: 'sen', markiert: false },
    ])
  })

  test('markiert jedes Wort und behandelt Sonderzeichen als Text', () => {
    expect(hervorheben('Ida (Crew)', 'ida (')).toEqual([
      { text: 'Ida', markiert: true },
      { text: ' ', markiert: false },
      { text: '(', markiert: true },
      { text: 'Crew)', markiert: false },
    ])
  })

  test('lässt den Text ohne Suchbegriff unverändert', () => {
    expect(hervorheben('Mila', ' ')).toEqual([{ text: 'Mila', markiert: false }])
  })
})
