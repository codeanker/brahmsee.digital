import { describe, expect, it } from 'vitest'

import { filtereUnvertraeglich, leseUnvertraeglichFilter } from './unvertraeglich.js'

const person = {
  name: 'Mia Muster',
  gruppeId: 'kiel',
  essensortId: 'saal',
  essgewohnheit: 'VEGAN' as const,
  arten: ['LAKTOSE' as const, 'GLUTEN' as const],
  weitere: [],
  mahlzeitIds: ['fr-a'],
}
const personen = [
  person,
  { ...person, name: 'Ole Test', gruppeId: 'husum', essensortId: null, essgewohnheit: 'OMNIVOR' as const, arten: [], weitere: ['Nüsse'], mahlzeitIds: ['fr-a', 'sa-f'] },
]
const namen = (query: Record<string, unknown>) =>
  filtereUnvertraeglich(personen, leseUnvertraeglichFilter(query)).map(({ name }) => name)

describe('Filter der Unverträglichkeiten', () => {
  it.each([
    [{}, ['Mia Muster', 'Ole Test']],
    [{ art: 'GLUTEN' }, ['Mia Muster']],
    [{ art: 'WEITERE' }, ['Ole Test']],
    [{ art: 'SCHWEIN' }, []],
    [{ mahlzeit: 'sa-f' }, ['Ole Test']],
    [{ gliederung: 'kiel,husum' }, ['Mia Muster', 'Ole Test']],
    [{ gliederung: 'kiel', ernaehrung: 'OMNIVOR' }, []],
    [{ essensort: 'keiner' }, ['Ole Test']],
    [{ suche: ' MIA ' }, ['Mia Muster']],
  ])('%j', (query, erwartet) => expect(namen(query)).toEqual(erwartet))

  it('übergeht unbekannte Werte in der Adresse', () => {
    expect(namen({ art: 'x', suche: ['a', 'b'] })).toHaveLength(2)
  })
})
