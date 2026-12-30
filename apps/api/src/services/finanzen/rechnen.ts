/**
 * Kalkulation, Plan und Ist, Kasse und Kiosk. Alle Beträge sind ganze Cent. Die Datei hängt nur von Typen ab, weil das
 * Frontend sie mitbenutzt.
 */
import type { BuchungRichtung, PostenZweck } from '@prisma/client'

type Grundlage = { zahlende: number; naechte: number; beitrag: number; zuschuss: number }
type Schlafplatz = { personen: number; preisProNacht: number; zahlend: boolean }
type Kalkposten = { kalkAusgaben: number; kalkEinnahmen: number }

const addiere = <T>(liste: readonly T[], wert: (eintrag: T) => number) => liste.reduce((n, eintrag) => n + wert(eintrag), 0)

export function rechneSchlafplatz({ naechte, beitrag }: Pick<Grundlage, 'naechte' | 'beitrag'>, platz: Schlafplatz) {
  const kosten = platz.personen * platz.preisProNacht * naechte
  const beitraege = platz.zahlend ? platz.personen * beitrag : 0
  return { kosten, beitraege, differenz: beitraege - kosten }
}

/** Ergebnis der Kalkulation. `posten` sind alle Kosten und Einnahmen außer Schlafplätzen und Beiträgen. */
export function rechneKalkulation(
  grundlage: Grundlage,
  schlafplaetze: readonly Schlafplatz[],
  posten: readonly Kalkposten[]
) {
  const { zahlende, beitrag, zuschuss } = grundlage
  const schlafen = (zahlend: boolean) =>
    addiere(
      schlafplaetze.filter((platz) => platz.zahlend === zahlend),
      (platz) => rechneSchlafplatz(grundlage, platz).kosten
    )
  const schlafenZahlende = schlafen(true)
  const fest = schlafen(false) + addiere(posten, ({ kalkAusgaben }) => kalkAusgaben)
  const andereEinnahmen = addiere(posten, ({ kalkEinnahmen }) => kalkEinnahmen)

  const ausgaben = schlafenZahlende + fest
  const einnahmen = zahlende * beitrag + andereEinnahmen
  const jePerson = (betrag: number) => (zahlende > 0 ? Math.round(betrag / zahlende) : 0)

  /** Schlafplätze der Zahlenden wachsen mit der Personenzahl, alles andere bleibt gleich */
  const ergebnisBei = (personen: number, beitragNeu: number) =>
    personen * beitragNeu - (zahlende > 0 ? Math.round((schlafenZahlende * personen) / zahlende) : 0) - fest + andereEinnahmen

  const ergebnis = einnahmen - ausgaben
  return {
    einnahmen,
    ausgaben,
    ergebnis,
    zuschussUebrig: zuschuss + ergebnis,
    kostenJePerson: jePerson(ausgaben - andereEinnahmen),
    beitragMitZuschuss: Math.max(0, jePerson(ausgaben - andereEinnahmen - zuschuss)),
    ergebnisBei,
  }
}

type Istwerte = { planAusgaben: number; planEinnahmen: number; istAusgaben: number; istEinnahmen: number }

/** Ergebnis und Abweichung. Plus heißt: besser als geplant. */
export function rechnePlanUndIst(posten: readonly Istwerte[]) {
  const planAusgaben = addiere(posten, (p) => p.planAusgaben)
  const planEinnahmen = addiere(posten, (p) => p.planEinnahmen)
  const istAusgaben = addiere(posten, (p) => p.istAusgaben)
  const istEinnahmen = addiere(posten, (p) => p.istEinnahmen)
  const ergebnisPlan = planEinnahmen - planAusgaben
  const ergebnisIst = istEinnahmen - istAusgaben
  return { planAusgaben, planEinnahmen, istAusgaben, istEinnahmen, ergebnisPlan, ergebnisIst, abweichung: ergebnisIst - ergebnisPlan }
}

type Kassenzeile = { richtung: BuchungRichtung; betrag: number }

const mitVorzeichen = ({ richtung, betrag }: Kassenzeile) => (richtung === 'EINNAHME' ? betrag : -betrag)

/** Ergänzt jede Zeile um den Bestand danach. Die Zeilen müssen nach Nummer sortiert sein. */
export function rechneKassenbuch<T extends Kassenzeile>(anfang: number, zeilen: readonly T[]) {
  let bestand = anfang
  const mitBestand = zeilen.map((zeile) => {
    bestand += mitVorzeichen(zeile)
    return { ...zeile, bestand }
  })
  const summe = (richtung: BuchungRichtung) =>
    addiere(
      zeilen.filter((zeile) => zeile.richtung === richtung),
      ({ betrag }) => betrag
    )
  return { zeilen: mitBestand, einnahmen: summe('EINNAHME'), ausgaben: summe('AUSGABE'), bestand }
}

/** Werte in Cent */
export const scheine = [5000, 2000, 1000, 500] as const
export const muenzen = [200, 100, 50, 20, 10, 5, 2, 1] as const
const geldwerte: readonly number[] = [...scheine, ...muenzen]

/** Anzahl je Schein und Münze, Schlüssel ist der Wert in Cent */
export type Stueckelung = Record<string, number>

export const istStueckelung = (stueck: Stueckelung) => Object.keys(stueck).every((wert) => geldwerte.includes(Number(wert)))
export const zaehleGeld = (stueck: Stueckelung) => geldwerte.reduce((n, wert) => n + wert * (stueck[wert] ?? 0), 0)

/** Einnahmen eines Tages: was in der Kasse liegt und was daraus bezahlt wurde, ohne das Wechselgeld */
export const kioskEinnahmen = (tag: { gezaehlt: number; ausKasse: number; wechselgeld: number }) =>
  tag.gezaehlt + tag.ausKasse - tag.wechselgeld

type Artikel = { einkauf: number; preis: number; gekauft: number; rest: number | null }

/** Verkauft ist, was gekauft wurde und nicht mehr da ist. Ohne gezählten Rest gibt es noch keine Werte. */
export function rechneArtikel({ einkauf, preis, gekauft, rest }: Artikel) {
  if (rest === null) return { verkauft: null, einnahme: 0, ueberschuss: 0 }
  const verkauft = gekauft - rest
  return { verkauft, einnahme: verkauft * preis, ueberschuss: verkauft * (preis - einkauf) }
}

/** Buchungen, zu denen eine Rechnung oder Quittung gehört */
export const brauchtBeleg = (buchung: { richtung: BuchungRichtung; betrag: number; automatisch: boolean; zweck: PostenZweck | null }) =>
  buchung.richtung === 'AUSGABE' && buchung.betrag > 0 && !buchung.automatisch && buchung.zweck !== 'KASSENDIFFERENZEN'
