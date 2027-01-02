import type { RouterOutput } from '@codeanker/api'

type Seite = RouterOutput['unterveranstaltung']['publicGet']
/** Aussehen der öffentlichen Seiten, vom Server schon aufgelöst */
export type Gestaltung = Seite['gestaltung']
export type Farbwelt = Gestaltung['farbwelt']
export type Zeichnung = Gestaltung['zeichnung']
export type GrundZeichnung = Seite['gruende'][number]['zeichnung']

export const stilNamen: Record<Gestaltung['seitenstil'], string> = { GEZEICHNET: 'Gezeichnet', SCHLICHT: 'Schlicht' }
export const farbweltNamen: Record<Farbwelt, string> = {
  WALD: 'Wald',
  KUESTE: 'Küste',
  HERBST: 'Herbst',
  ABEND: 'Abend',
  WINTER: 'Winter',
}
export const zeichnungNamen: Record<Zeichnung, string> = {
  ZELTLAGER: 'Zeltlager',
  WASSER: 'Am Wasser',
  HAUS: 'Haus',
  FEST: 'Fest',
}
export const grundZeichnungNamen: Record<GrundZeichnung, string> = {
  ZELT: 'Zelt',
  SEE: 'See',
  RETTUNGSRING: 'Rettungsring',
  LEUCHTTURM: 'Leuchtturm',
  LAGERFEUER: 'Lagerfeuer',
  HAUS: 'Haus',
  GRUPPE: 'Gruppe',
  MUSIK: 'Musik',
  LERNEN: 'Lernen',
  ESSEN: 'Essen',
  GEPAECK: 'Gepäck',
  BUS: 'Bus',
}

/** Schlüssel der Namen in ihrer Reihenfolge, für Auswahlfelder */
export const werte = <T extends string>(namen: Record<T, string>) => Object.keys(namen) as T[]

/** Setzt die Farben aus `assets/farbwelten.css` für alles darin */
export const farbklasse = (farbwelt: Farbwelt) => `farbwelt-${farbwelt.toLowerCase()}`
/** Kleiner Punkt in der Farbe der Knöpfe */
export const farbpunkt = (farbwelt: Farbwelt) => `${farbklasse(farbwelt)} bg-fw-knopf`

const kacheln = import.meta.glob<string>('@/assets/zeichnungen/kacheln/*.webp', { eager: true, import: 'default' })

const kachelbild = (name: string) => kacheln[`/src/assets/zeichnungen/kacheln/${name}.webp`]!

/** Kleines Bild der Zeichnung in dieser Farbwelt, erzeugt aus den SVG-Dateien */
export const kachel = ({ farbwelt, zeichnung }: Pick<Gestaltung, 'farbwelt' | 'zeichnung'>) =>
  kachelbild(`${zeichnung}-${farbwelt}`.toLowerCase())
/** Beispiel einer schlichten Seite */
export const kachelSchlicht = kachelbild('schlicht')
