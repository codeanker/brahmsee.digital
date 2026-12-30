import { expect, it } from 'vitest'

import { fasseUeberweisungen, sepaDatei, sepaText } from './sepa.js'

const konto = { inhaber: 'Jugend & Übungskasse', iban: 'DE89370400440532013000' }

it('ersetzt Zeichen, die Banken nicht annehmen', () => {
  expect(sepaText('Jörn Møller <Test> & Söhne', 70)).toBe('Joern M ller Test Soehne')
  expect(sepaText('a'.repeat(200), 140)).toHaveLength(140)
})

it('überweist je Konto einmal', () => {
  const ueberweisungen = fasseUeberweisungen(
    [
      { inhaber: 'A', iban: 'DE1', betrag: 86_40 },
      { inhaber: 'B', iban: 'DE2', betrag: 48_40 },
      { inhaber: 'B', iban: 'DE2', betrag: 34_40 },
    ],
    'Auslagen'
  )
  expect(ueberweisungen.map(({ iban, betrag }) => [iban, betrag])).toEqual([
    ['DE1', 86_40],
    ['DE2', 82_80],
  ])
})

it('nennt Anzahl, Summe und Ausführungstag', () => {
  const xml = sepaDatei(
    { id: '01980000-0000-7000-8000-000000000001', erstelltAm: new Date('2027-05-26T10:00:00Z'), ausfuehrenAm: new Date('2027-05-28'), konto },
    [
      { inhaber: 'Ä & B', iban: 'DE89370400440532013000', betrag: 5, zweck: 'Fahrt <1>' },
      { inhaber: 'C', iban: 'DE89370400440532013000', betrag: 169_15, zweck: 'Fahrt' },
    ]
  )
  expect(xml.match(/<CtrlSum>169\.20<\/CtrlSum>/g)).toHaveLength(2)
  expect(xml).toContain('<InstdAmt Ccy="EUR">0.05</InstdAmt>')
  expect(xml).toContain('<ReqdExctnDt><Dt>2027-05-28</Dt></ReqdExctnDt>')
  expect(xml).toContain('<Nm>Jugend Uebungskasse</Nm>')
  expect(xml).toContain('<Ustrd>Fahrt 1</Ustrd>')
  expect(/<MsgId>(.+)<\/MsgId>/.exec(xml)?.[1]?.length).toBeLessThanOrEqual(35)
})
