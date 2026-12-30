import { expect, it } from 'vitest'

import { alsCsv, rechnungsspalten, rechnungszeilen, type Exportposition } from './export.js'

const lauf = {
  empfaenger: 'GLIEDERUNG' as const,
  rechnungsdatum: new Date('2027-04-20'),
  zahlungsziel: 14,
  buchhaltungskonto: '4400',
  kostenstelle: null,
}
const person = (name: string, edv: string, betraege: Partial<Exportposition> = {}): Exportposition => ({
  anmeldungId: name,
  person: name,
  email: `${name}@example.org`,
  mitgliedsnummer: `M-${name}`,
  gliederungName: `Ort ${edv}`,
  gliederungEdv: edv,
  gliederungEmail: `${edv}@example.org`,
  beitrag: 98_00,
  storno: 0,
  tshirt: 0,
  ...betraege,
})

it('fasst je Gliederung gleiche Beträge zu einer Position zusammen', () => {
  const zeilen = rechnungszeilen(lauf, 'Testlager', [
    person('a', '1001', { tshirt: 18_00 }),
    person('b', '1001'),
    person('c', '1002', { beitrag: -98_00, storno: 78_40 }),
  ])
  const kurz = zeilen.map((z) => [
    z.Mitgliedsnummer,
    z.Rechnungsinkrement,
    z.Positionsinkrement,
    z.Positionsbezeichnung,
    z.Menge,
    z['Einzelpreis(Brutto)'],
  ])
  expect(kurz).toEqual([
    ['1001', '1', '1', 'Teilnahmebeitrag Testlager', '2', '98,00'],
    ['1001', '1', '2', 'T-Shirt Testlager', '1', '18,00'],
    ['1002', '2', '1', 'Gutschrift Teilnahmebeitrag Testlager', '1', '-98,00'],
    ['1002', '2', '2', 'Storno Testlager', '1', '78,40'],
  ])
  expect(zeilen[0]).toMatchObject({ Datum: '20.04.2027', Fälligkeit: '04.05.2027', Buchhaltungskonto: '4400', 'Empfänger-Email': '1001@example.org' })
})

it('schreibt auf Wunsch jeder Person eine eigene Rechnung', () => {
  const zeilen = rechnungszeilen({ ...lauf, empfaenger: 'PERSON' }, 'Testlager', [person('a', '1001'), person('b', '1001')])
  expect(zeilen.map((z) => [z.Mitgliedsnummer, z.Rechnungsinkrement, z['Empfänger-Email']])).toEqual([
    ['M-a', '1', 'a@example.org'],
    ['M-b', '2', 'b@example.org'],
  ])
})

it('behält den Aufbau der Datei und schützt vor Formeln', () => {
  const [zeile] = rechnungszeilen(lauf, '=Test;"lager"', [person('a', '1001', { beitrag: -98_00 })])
  const [kopf, inhalt] = alsCsv([zeile!]).split('\r\n')
  expect(kopf).toBe(`\uFEFF${rechnungsspalten.join(';')}`)
  expect(kopf!.split(';')).toHaveLength(29)
  expect(inhalt).toContain(`"'=Test;""lager"""`)
  expect(inhalt).toContain(';-98,00;')
})
