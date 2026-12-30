import { describe, expect, it } from 'vitest'

import {
  aufteilen,
  kennzahlen,
  niemand,
  nochZuVerteilen,
  raumnamen,
  stand,
  vorschlag,
  zuPruefen,
  type Plan,
  type Raum,
  type Zahlen,
} from './rechnen'

const zahlen = (weiblich: number, maennlich = 0, divers = 0): Zahlen => ({ weiblich, maennlich, divers })
const raum = (id: string, plaetze: number, belegungen: [string, Zahlen][] = [], reserviertFuer: string | null = null): Raum => ({
  id,
  name: id,
  art: 'ZIMMER',
  plaetze,
  reserviertFuer,
  bemerkung: null,
  zelt: null,
  belegungen: belegungen.map(([unterveranstaltungId, b]) => ({ unterveranstaltungId, ...b })),
})
const plan = (raeume: Raum[], gruppen: [string, Zahlen][]): Plan => ({
  ort: null,
  unterkuenfte: [{ id: 'haus', name: 'Haus', zusatz: null, raeume }],
  gruppen: gruppen.map(([id, z]) => ({ id, name: id, type: 'GLIEDERUNG', ...z })),
})
const leer = (id: string, plaetze: number, vorhanden = niemand, gesperrt = false) => ({ id, plaetze, vorhanden, gesperrt })

describe('Vorschlag', () => {
  it('füllt getrennt nach Geschlecht, ohne in volle Zelte zu legen', () => {
    const zelte = [leer('7', 10, zahlen(10)), leer('8', 10, zahlen(6)), leer('9', 15), leer('10', 10), leer('11', 15, zahlen(0, 15))]
    expect(vorschlag(zelte, zahlen(18, 10), true)).toEqual({
      '7': niemand,
      '8': zahlen(4),
      '9': zahlen(14),
      '10': zahlen(0, 10),
      '11': niemand,
    })
  })

  it('mischt erst, wenn es anders nicht geht', () => {
    expect(vorschlag([leer('a', 4), leer('b', 4)], zahlen(5, 3), true)).toEqual({ a: zahlen(4), b: zahlen(1, 3) })
  })

  it('füllt ohne Trennung der Reihe nach und lässt reservierte Räume aus', () => {
    const raeume = [leer('a', 4), leer('b', 9, niemand, true), leer('c', 4)]
    expect(vorschlag(raeume, zahlen(3, 2), false)).toEqual({ a: zahlen(3, 1), b: niemand, c: zahlen(0, 1) })
  })
})

it('teilt die Zahlen je Raum auf mehrere Gruppen auf', () => {
  const gruppen = [
    { id: 'n', offen: zahlen(10, 8) },
    { id: 'r', offen: zahlen(8, 2) },
  ]
  expect(aufteilen(gruppen, { '8': zahlen(4), '9': zahlen(14), '10': zahlen(0, 10) })).toEqual([
    // Schlüssel aus Ziffern stehen in einem Objekt immer aufsteigend
    { gruppeId: 'n', raumId: '8', ...zahlen(4) },
    { gruppeId: 'n', raumId: '9', ...zahlen(6) },
    { gruppeId: 'r', raumId: '9', ...zahlen(8) },
    { gruppeId: 'n', raumId: '10', ...zahlen(0, 8) },
    { gruppeId: 'r', raumId: '10', ...zahlen(0, 2) },
  ])
})

it('zählt Plätze, ohne freie und überbelegte zu verrechnen', () => {
  const beispiel = plan(
    [raum('a', 4, [['x', zahlen(3)]]), raum('b', 6, [['x', zahlen(0, 7)]]), raum('c', 4, [], 'Sanität')],
    [
      ['x', zahlen(4, 7)],
      ['y', zahlen(2)],
      ['z', niemand],
    ]
  )
  expect(kennzahlen(beispiel)).toEqual({
    plaetze: 14,
    belegt: 10,
    frei: 1,
    zuViel: 1,
    reserviert: 4,
    offen: 3,
    personen: 13,
    gruppen: 2,
  })
  expect(nochZuVerteilen(beispiel).map(({ id, offen }) => [id, offen])).toEqual([
    ['x', zahlen(1)],
    ['y', zahlen(2)],
  ])
  expect(beispiel.unterkuenfte[0]!.raeume.map(stand)).toEqual(['teilweise', 'zuViele', 'reserviert'])
})

it('nennt, was geprüft werden sollte, das Schwerste zuerst', () => {
  const beispiel = plan([raum('a', 4, [['x', zahlen(1, 2)]]), raum('b', 1, [['x', zahlen(2)]])], [['x', zahlen(2, 2)]])
  expect(zuPruefen(beispiel).map(({ titel, text }) => `${titel}: ${text}`)).toEqual([
    'x: Belegt 5 Plätze, bestätigt sind 4 Personen',
    'Haus, b: 2 Personen auf 1 Platz',
    'Haus, a: Gemischt belegt: 1 weiblich, 2 männlich',
  ])
})

it.each([
  [[1, 2, 3, 105], false, 'Zelt 1 bis 105'],
  [[7, 8], false, 'Zelt 7 und 8'],
  [[7, 8, 10], true, 'Zelt 7, 8 und 10'],
  [[3, 4, 5, 6], true, 'Zelt 3 bis 6'],
  [[1, 3, 4, 5, 9], true, 'Zelt 1, 3 bis 5 und 9'],
  [[17], true, 'Zelt 17'],
])('fasst %j zusammen', (nummern, jede, text) => {
  expect(raumnamen(nummern.map((n) => `Zelt ${n}`), jede)).toBe(text)
})
