/**
 * Bedarf und Bestand der T-Shirts. Die Datei hängt nur von Typen ab, weil das Frontend sie mitbenutzt.
 */
import type { TshirtBuchungArt, UnterveranstaltungType } from '@prisma/client'

/** Stückzahl je Größe */
export type Mengen = Record<string, number>
type Groesse = { id: string; reserve: number }
type Gruppe = { id: string; type: UnterveranstaltungType; mengen: Mengen }
type Buchung = { art: TshirtBuchungArt; gruppeId: string | null; mengen: Mengen }

export const summe = (mengen: Mengen) => Object.values(mengen).reduce((n, menge) => n + menge, 0)

const addiere = (liste: readonly { mengen: Mengen }[], id: string) =>
  liste.reduce((n, { mengen }) => n + (mengen[id] ?? 0), 0)

/** Was bestellt werden muss: die Größen aus den Anmeldungen und die Reserve für den freien Verkauf */
export function rechneBedarf<T extends Groesse>(groessen: readonly T[], gruppen: readonly Gruppe[]) {
  const crew = gruppen.filter(({ type }) => type === 'CREW')
  const andere = gruppen.filter(({ type }) => type !== 'CREW')
  return groessen.map((groesse) => {
    const teilnehmende = addiere(andere, groesse.id)
    const fuerCrew = addiere(crew, groesse.id)
    return { groesse, teilnehmende, crew: fuerCrew, reserve: groesse.reserve, zusammen: teilnehmende + fuerCrew + groesse.reserve }
  })
}

/**
 * Was noch da ist. Vorbestellte T-Shirts bleiben zurückgelegt, bis die Gruppe sie bekommen hat, nur der Rest ist frei für
 * den Verkauf. Eine Zählung verschiebt den Bestand um den gefundenen Unterschied.
 */
export function rechneBestand<T extends Groesse>(
  groessen: readonly T[],
  gruppen: readonly Gruppe[],
  buchungen: readonly Buchung[]
) {
  const je = (art: TshirtBuchungArt) => buchungen.filter((buchung) => buchung.art === art)
  const [bestellungen, ausgaben, verkaeufe, zaehlungen] = (
    ['BESTELLUNG', 'AUSGABE', 'VERKAUF', 'ZAEHLUNG'] as const
  ).map(je) as [Buchung[], Buchung[], Buchung[], Buchung[]]
  const versorgt = new Set(ausgaben.map(({ gruppeId }) => gruppeId))
  const wartend = gruppen.filter(({ id }) => !versorgt.has(id))
  return groessen.map((groesse) => {
    const bestellt = addiere(bestellungen, groesse.id)
    const ausgegeben = addiere(ausgaben, groesse.id)
    const verkauft = addiere(verkaeufe, groesse.id)
    const da = bestellt - ausgegeben - verkauft + addiere(zaehlungen, groesse.id)
    const vorbestellt = addiere(wartend, groesse.id)
    return { groesse, bestellt, ausgegeben, verkauft, da, vorbestellt, frei: Math.max(0, da - vorbestellt) }
  })
}

/** Was jede Gruppe bekommt. Nach der Ausgabe zählt, was sie mitgenommen hat, auch wenn sich danach eine Größe ändert. */
export function rechneAusgabe<T extends Gruppe>(gruppen: readonly T[], buchungen: readonly Buchung[]) {
  return gruppen.map((gruppe) => {
    const ausgabe = buchungen.find(({ art, gruppeId }) => art === 'AUSGABE' && gruppeId === gruppe.id)
    return { gruppe, ausgegeben: ausgabe !== undefined, mengen: ausgabe?.mengen ?? gruppe.mengen }
  })
}

type Preise = { preisVorbestellt: number; crewKostenlos: boolean; imBeitragEnthalten: boolean }

/** Was ein vorbestelltes T-Shirt zusätzlich zum Beitrag kostet, in Cent */
export function tshirtPreis(angebot: Preise, type: UnterveranstaltungType) {
  if (angebot.imBeitragEnthalten || (type === 'CREW' && angebot.crewKostenlos)) return 0
  return angebot.preisVorbestellt
}
