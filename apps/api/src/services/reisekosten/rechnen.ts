/** Erstattung für Fahrten der Crew. Die Datei hängt nur von Typen ab, weil das Frontend sie mitbenutzt. */
import type { ReisekostenFrist } from '@prisma/client'

/** `bis` ist der letzte Kilometer der Stufe, bei der letzten leer */
export type Staffelstufe = { bis: number | null; betrag: number }
export type Rechenzeile = { km: number; satz: number; betrag: number }
export type Satz = { stufen: readonly Staffelstufe[]; jeHinUndRueck: boolean; festerBetrag: boolean; materialJeKm: number }

export const sortiereStufen = <T extends { bis: number | null }>(stufen: readonly T[]) =>
  [...stufen].sort((a, b) => (a.bis ?? Infinity) - (b.bis ?? Infinity))

/** Verteilt die Kilometer auf die Stufen. Bei festen Beträgen zählt nur die Stufe, in der die Strecke endet. */
export function rechneStaffel(stufen: readonly Staffelstufe[], km: number, festerBetrag = false): Rechenzeile[] {
  if (km <= 0) return []
  const sortiert = sortiereStufen(stufen)
  if (festerBetrag) {
    const stufe = sortiert.find(({ bis }) => bis === null || km <= bis)
    return stufe ? [{ km, satz: stufe.betrag, betrag: stufe.betrag }] : []
  }
  const zeilen: Rechenzeile[] = []
  let von = 0
  for (const { bis, betrag } of sortiert) {
    const anteil = Math.min(km, bis ?? km) - von
    if (anteil <= 0) break
    zeilen.push({ km: anteil, satz: betrag, betrag: anteil * betrag })
    von += anteil
  }
  return zeilen
}

/** Rechenweg einer Fahrt. `km` gilt für eine Richtung. */
export function rechneFahrt({ km, richtungen }: { km: number; richtungen: number }, satz: Satz, material: boolean): Rechenzeile[] {
  const gesamt = km * richtungen
  if (gesamt <= 0) return []
  if (material) return [{ km: gesamt, satz: satz.materialJeKm, betrag: gesamt * satz.materialJeKm }]
  if (satz.jeHinUndRueck) return rechneStaffel(satz.stufen, gesamt, satz.festerBetrag)
  return Array.from({ length: richtungen }, () => rechneStaffel(satz.stufen, km, satz.festerBetrag)).flat()
}

export const erstattung = (zeilen: readonly { betrag: number }[]) => zeilen.reduce((n, { betrag }) => n + betrag, 0)

/** Letzter Tag zum Abgeben, gerechnet ab dem Ende der Veranstaltung */
export function abgabefrist(ende: Date, frist: ReisekostenFrist): Date | null {
  if (frist === 'FOLGEMONAT') return new Date(Date.UTC(ende.getUTCFullYear(), ende.getUTCMonth() + 1, 15))
  if (frist === 'VIER_WOCHEN') return new Date(ende.getTime() + 28 * 24 * 60 * 60 * 1000)
  return null
}

/** Die Fassung, die an dem Tag gilt: die jüngste, die schon begonnen hat */
export function satzAm<T extends { gueltigAb: Date }>(saetze: readonly T[], tag: Date): T | undefined {
  return saetze
    .filter(({ gueltigAb }) => gueltigAb <= tag)
    .reduce<T | undefined>((bester, satz) => (bester && bester.gueltigAb > satz.gueltigAb ? bester : satz), undefined)
}
