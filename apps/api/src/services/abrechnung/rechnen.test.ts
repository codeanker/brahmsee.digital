import { describe, expect, it } from 'vitest'

import { fasseZusammen, rechneAenderung, rechneAnspruch, zusammen } from './rechnen.js'

const regeln = {
  stornoBezug: 'BEGINN' as const,
  stornoEinheit: 'PROZENT' as const,
  stornoStufen: [
    { tage: 31, wert: 0 },
    { tage: 15, wert: 10 },
    { tage: 8, wert: 50 },
    { tage: 1, wert: 80 },
  ],
  stornoNachBeginn: 100,
  stornoTshirtVoll: true,
  beginn: new Date('2027-05-14'),
  meldeschluss: new Date('2027-04-14'),
}
const bestaetigt = {
  status: 'BESTAETIGT' as const,
  beitrag: 98_00,
  beitragAbweichend: null,
  abgemeldetAm: null,
  stornoAbweichend: null,
  tshirtBestellt: true,
  tshirtPreis: 18_00,
}
const abgemeldet = (tag: string) => ({ ...bestaetigt, status: 'STORNIERT' as const, abgemeldetAm: new Date(tag) })

describe('Anspruch', () => {
  it('nimmt Beitrag und T-Shirt, sobald die Anmeldung bestätigt ist', () => {
    expect(rechneAnspruch(bestaetigt, regeln)).toMatchObject({ beitrag: 98_00, storno: 0, tshirt: 18_00, regel: 'voller Beitrag' })
    expect(zusammen(rechneAnspruch({ ...bestaetigt, status: 'OFFEN' }, regeln))).toBe(0)
    expect(zusammen(rechneAnspruch({ ...bestaetigt, status: 'ABGELEHNT' }, regeln))).toBe(0)
  })

  it.each([
    ['2027-04-13', 31, 0],
    ['2027-04-28', 16, 9_80],
    ['2027-05-02', 12, 49_00],
    ['2027-05-11', 3, 78_40],
    ['2027-05-14', 0, 98_00],
    ['2027-05-16', -2, 98_00],
  ])('rechnet bei Abmeldung am %s mit der passenden Stufe', (tag, tage, storno) => {
    expect(rechneAnspruch(abgemeldet(tag), regeln)).toMatchObject({ beitrag: 0, tage, storno, tshirt: 18_00, abweichend: false })
  })

  it('zählt auf Wunsch ab dem Meldeschluss', () => {
    expect(rechneAnspruch(abgemeldet('2027-04-02'), { ...regeln, stornoBezug: 'MELDESCHLUSS' })).toMatchObject({ tage: 12, storno: 49_00 })
  })

  it('lässt einen eigenen Betrag zu und markiert ihn', () => {
    const anspruch = rechneAnspruch({ ...abgemeldet('2027-05-02'), stornoAbweichend: 20_00 }, regeln)
    expect(anspruch).toMatchObject({ storno: 20_00, nachRegel: 49_00, abweichend: true })
    expect(zusammen(anspruch)).toBe(38_00)
    expect(rechneAnspruch({ ...abgemeldet('2027-05-02'), stornoAbweichend: 0 }, regeln).storno).toBe(0)
  })

  it('berechnet T-Shirts nach einer Abmeldung nur, wenn die Regel das vorsieht', () => {
    expect(rechneAnspruch(abgemeldet('2027-05-02'), { ...regeln, stornoTshirtVoll: false }).tshirt).toBe(0)
  })

  it('verlangt nichts, wenn die Anmeldung nie bestätigt war', () => {
    expect(zusammen(rechneAnspruch({ ...bestaetigt, status: 'STORNIERT' }, regeln))).toBe(0)
  })
})

describe('Änderung seit dem vorigen Lauf', () => {
  const voll = { beitrag: 98_00, storno: 0, tshirt: 0, tshirtStueck: 0 }

  it('lässt Personen ohne Unterschied weg', () => {
    expect(rechneAenderung('BESTAETIGT', voll, voll, false)).toBeNull()
  })

  it('unterscheidet Anmeldung, Nachmeldung, Korrektur und Abmeldung', () => {
    expect(rechneAenderung('BESTAETIGT', voll, undefined, true)?.art).toBe('ANMELDUNG')
    expect(rechneAenderung('BESTAETIGT', voll, undefined, false)?.art).toBe('NACHMELDUNG')
    expect(rechneAenderung('BESTAETIGT', { ...voll, beitrag: 50_00 }, voll, false)).toMatchObject({ art: 'KORREKTUR', beitrag: -48_00 })
    const storno = { ...voll, beitrag: 0, storno: 78_40 }
    const abmeldung = rechneAenderung('STORNIERT', storno, voll, false)!
    expect(abmeldung).toMatchObject({ art: 'ABMELDUNG', beitrag: -98_00, storno: 78_40 })
    expect(zusammen(abmeldung)).toBe(-19_60)
  })

  it('verschiebt nichts mehr, wenn die Abmeldung abgerechnet ist', () => {
    const storno = { ...voll, beitrag: 0, storno: 78_40 }
    expect(rechneAenderung('STORNIERT', storno, storno, false)).toBeNull()
  })
})

it('zählt Rechnungen und Gutschriften je Gliederung', () => {
  const basis = { beitrag: 0, storno: 0, tshirt: 0 }
  expect(
    fasseZusammen([
      { ...basis, art: 'NACHMELDUNG', gruppe: 'a', beitrag: 98_00 },
      { ...basis, art: 'ABMELDUNG', gruppe: 'a', beitrag: -98_00, storno: 78_40 },
      { ...basis, art: 'ABMELDUNG', gruppe: 'b', beitrag: -98_00, storno: 49_00 },
    ])
  ).toEqual({
    beitraege: 98_00,
    abgemeldete: -196_00,
    storno: 127_40,
    tshirts: 0,
    ergebnis: 29_40,
    rechnungen: 1,
    gutschriften: 1,
  })
})
