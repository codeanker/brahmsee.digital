import { describe, expect, it } from 'vitest'

import { istIban, kurzeIban } from '../../util/iban.js'
import {
  kioskEinnahmen,
  rechneArtikel,
  rechneKalkulation,
  rechneKassenbuch,
  rechnePlanUndIst,
  rechneSchlafplatz,
  zaehleGeld,
} from './rechnen.js'

const grundlage = { zahlende: 430, naechte: 3, beitrag: 98_00, zuschuss: 9000_00 }
const schlafplaetze = [
  { personen: 200, preisProNacht: 35_00, zahlend: true },
  { personen: 230, preisProNacht: 27_50, zahlend: true },
  { personen: 25, preisProNacht: 35_00, zahlend: false },
]
const posten = [{ kalkAusgaben: 14_650_00, kalkEinnahmen: 7260_00 }]

describe('Kalkulation', () => {
  it('rechnet Schlafplätze mit und ohne Beitrag', () => {
    expect(rechneSchlafplatz(grundlage, schlafplaetze[0]!)).toEqual({ kosten: 21_000_00, beitraege: 19_600_00, differenz: -1400_00 })
    expect(rechneSchlafplatz(grundlage, schlafplaetze[2]!)).toEqual({ kosten: 2625_00, beitraege: 0, differenz: -2625_00 })
  })

  it('kommt auf Ergebnis, Zuschuss und Beitrag je Person', () => {
    expect(rechneKalkulation(grundlage, schlafplaetze, posten)).toMatchObject({
      einnahmen: 49_400_00,
      ausgaben: 57_250_00,
      ergebnis: -7850_00,
      zuschussUebrig: 1150_00,
      kostenJePerson: 116_26,
      beitragMitZuschuss: 95_33,
    })
  })

  it('lässt nur die Schlafplätze der Zahlenden mit der Personenzahl wachsen', () => {
    const { ergebnisBei } = rechneKalkulation(grundlage, schlafplaetze, posten)
    expect(ergebnisBei(430, 98_00)).toBe(-7850_00)
    expect(Math.round(ergebnisBei(380, 95_00) / 100)).toBe(-9242)
    expect(Math.round(ergebnisBei(480, 102_00) / 100)).toBe(-5678)
  })

  it('teilt ohne Teilnehmende nicht durch null', () => {
    expect(rechneKalkulation({ ...grundlage, zahlende: 0 }, [], posten)).toMatchObject({ kostenJePerson: 0, ergebnis: -7390_00 })
  })
})

describe('Plan und Ist', () => {
  it('zählt geringere Ausgaben und höhere Einnahmen als besser', () => {
    const werte = rechnePlanUndIst([
      { planAusgaben: 100_00, istAusgaben: 80_00, planEinnahmen: 0, istEinnahmen: 0 },
      { planAusgaben: 0, istAusgaben: 0, planEinnahmen: 800_00, istEinnahmen: 646_00 },
    ])
    expect(werte).toMatchObject({ ergebnisPlan: 700_00, ergebnisIst: 566_00, abweichung: -134_00 })
  })
})

describe('Kasse', () => {
  it('führt den Bestand mit, auch über eine Gegenbuchung', () => {
    const { zeilen, bestand, ausgaben } = rechneKassenbuch(2000_00, [
      { richtung: 'AUSGABE', betrag: 286_35 },
      { richtung: 'EINNAHME', betrag: 418_70 },
      { richtung: 'AUSGABE', betrag: -286_35 },
    ])
    expect(zeilen.map((zeile) => zeile.bestand)).toEqual([1713_65, 2132_35, 2418_70])
    expect(bestand).toBe(2418_70)
    expect(ausgaben).toBe(0)
  })

  it('zählt Scheine und Münzen', () => {
    expect(
      zaehleGeld({ 5000: 11, 2000: 12, 1000: 13, 500: 15, 200: 14, 100: 17, 50: 12, 20: 19, 10: 15, 5: 15, 2: 11, 1: 13 })
    ).toBe(1052_40)
  })
})

describe('Kiosk', () => {
  it('zieht das Wechselgeld ab und zählt Bezahltes dazu', () => {
    expect(kioskEinnahmen({ gezaehlt: 1052_40, ausKasse: 0, wechselgeld: 150_00 })).toBe(902_40)
    expect(kioskEinnahmen({ gezaehlt: 500_00, ausKasse: 20_00, wechselgeld: 150_00 })).toBe(370_00)
  })

  it('rechnet Verkauf und Überschuss aus dem Rest', () => {
    expect(rechneArtikel({ einkauf: 45, preis: 100, gekauft: 600, rest: 38 })).toEqual({
      verkauft: 562,
      einnahme: 562_00,
      ueberschuss: 309_10,
    })
    expect(rechneArtikel({ einkauf: 45, preis: 100, gekauft: 600, rest: null }).verkauft).toBeNull()
  })
})

describe('IBAN', () => {
  it('erkennt Zahlendreher', () => {
    expect(istIban('DE89 3704 0044 0532 0130 00')).toBe(true)
    expect(istIban('DE89 3704 0044 0532 0103 00')).toBe(false)
    expect(istIban('DE89 3704')).toBe(false)
  })

  it('zeigt nur Anfang und Ende', () => {
    expect(kurzeIban('DE89370400440532013000')).toBe('DE89 … 0130 00')
  })
})
