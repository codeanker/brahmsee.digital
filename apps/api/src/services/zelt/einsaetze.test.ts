import { describe, expect, it } from 'vitest'

import { engpaesse, mitVerfuegbaren, type Einsatz } from './einsaetze.js'

const einsatz = (id: string, beginn: string, ende: string, zelte: Record<string, number>): Einsatz => ({
  id,
  name: id,
  beginn: new Date(beginn),
  ende: new Date(ende),
  zelte,
})

// Zahlen von der Tafel „Einsätze je Veranstaltung“
const bestand = { sg20: 11, sg30: 10 }
const einsaetze = [
  einsatz('Mai', '2027-05-14', '2027-05-17', { sg20: 7, sg30: 9 }),
  einsatz('Sommer', '2027-06-26', '2027-07-04', { sg20: 4, sg30: 1 }),
  einsatz('Verband', '2027-06-30', '2027-07-04', { sg20: 8, sg30: 8 }),
]

describe('Einsätze der Zelte', () => {
  it('zieht nur ab, was gleichzeitig woanders gebraucht wird', () => {
    const ergebnis = mitVerfuegbaren(einsaetze, bestand).map(({ zelte }) => zelte)
    expect(ergebnis).toEqual([
      { sg20: { gebraucht: 7, verfuegbar: 11 }, sg30: { gebraucht: 9, verfuegbar: 10 } },
      { sg20: { gebraucht: 4, verfuegbar: 3 }, sg30: { gebraucht: 1, verfuegbar: 2 } },
      { sg20: { gebraucht: 8, verfuegbar: 7 }, sg30: { gebraucht: 8, verfuegbar: 9 } },
    ])
  })

  it('nennt den gemeinsamen Zeitraum und was fehlt', () => {
    expect(engpaesse(einsaetze, bestand)).toEqual([
      {
        veranstaltungen: ['Sommer', 'Verband'],
        beginn: new Date('2027-06-30'),
        ende: new Date('2027-07-04'),
        fehlend: [{ typ: 'sg20', anzahl: 1 }],
      },
    ])
  })

  it('zählt auch einen gemeinsamen Tag als Überschneidung', () => {
    const amSelbenTag = [
      einsatz('A', '2027-05-01', '2027-05-03', { sg20: 11 }),
      einsatz('B', '2027-05-03', '2027-05-05', { sg20: 1 }),
    ]
    expect(engpaesse(amSelbenTag, bestand)).toHaveLength(1)
  })
})
