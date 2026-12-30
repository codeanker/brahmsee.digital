import { describe, expect, it } from 'vitest'

import { schichtAm, zaehle, zaehleWeitere, type Esser } from './zaehlen.js'

const esser = (angaben: Partial<Esser>): Esser => ({
  birthday: null,
  essgewohnheit: null,
  nahrungsmittelIntoleranzen: [],
  weitereIntoleranzen: [],
  ...angaben,
})

describe('Mengen für die Küche', () => {
  it('zählt Essensformen, Alter und Unverträglichkeiten', () => {
    const mengen = zaehle(
      [
        esser({ birthday: new Date('2011-05-14'), essgewohnheit: 'VEGAN', nahrungsmittelIntoleranzen: ['GLUTEN', 'LAKTOSE'] }),
        esser({ birthday: new Date('2011-05-15'), essgewohnheit: 'VEGETARISCH', weitereIntoleranzen: ['Nüsse'] }),
        esser({ weitereIntoleranzen: [' '] }),
      ],
      new Date('2027-05-14')
    )
    // Wer am ersten Tag 16 wird, zählt nicht mehr dazu
    expect(mengen).toEqual({
      personen: 3,
      unter16: 1,
      omnivor: 1,
      vegetarisch: 1,
      vegan: 1,
      ohneSchwein: 0,
      ohneLaktose: 1,
      ohneGluten: 1,
      ohneFructose: 0,
      weitere: 1,
    })
  })

  it('fasst gleiche Angaben zusammen und zählt jede Person einmal', () => {
    expect(
      zaehleWeitere([
        { weitereIntoleranzen: ['Nüsse', 'nüsse '] },
        { weitereIntoleranzen: ['NÜSSE', 'Erdbeeren'] },
        { weitereIntoleranzen: [''] },
      ])
    ).toEqual([
      { name: 'Nüsse', personen: 2 },
      { name: 'Erdbeeren', personen: 1 },
    ])
  })
})

describe('Schicht bei einer Mahlzeit', () => {
  const samstag = new Date('2027-05-15')
  const sonntag = new Date('2027-05-16')
  const zuordnungen = [
    { type: 'ABENDESSEN' as const, datum: null, schichtId: 'spaet' },
    { type: 'ABENDESSEN' as const, datum: samstag, schichtId: 'frueh' },
    { type: 'ABENDESSEN' as const, datum: sonntag, schichtId: null },
  ]

  it('nimmt den Tag vor der Vorgabe', () => {
    expect(schichtAm(zuordnungen, 'ABENDESSEN', null)).toBe('spaet')
    expect(schichtAm(zuordnungen, 'ABENDESSEN', samstag)).toBe('frueh')
    expect(schichtAm(zuordnungen, 'ABENDESSEN', new Date('2027-05-14'))).toBe('spaet')
  })
  it('lässt eine Schicht an einem Tag ausfallen', () => {
    expect(schichtAm(zuordnungen, 'ABENDESSEN', sonntag)).toBeNull()
    expect(schichtAm(zuordnungen, 'FRUEHSTUECK', samstag)).toBeNull()
  })
})
