import type { RouterOutput } from '@codeanker/api'

type Seite = RouterOutput['unterveranstaltung']['publicGet']
/** Aussehen der öffentlichen Seiten, vom Server schon aufgelöst */
export type Gestaltung = Seite['gestaltung']
export type Farbwelt = Gestaltung['farbwelt']
export type Zeichnung = Gestaltung['zeichnung']
export type GrundZeichnung = Seite['gruende'][number]['zeichnung']

/** Setzt die Farben aus `assets/farbwelten.css` für alles darin */
export const farbklasse = (farbwelt: Farbwelt) => `farbwelt-${farbwelt.toLowerCase()}`
const kacheln = import.meta.glob<string>('@/assets/zeichnungen/kacheln/*.webp', { eager: true, import: 'default' })

/** Kleines Bild der Zeichnung in dieser Farbwelt, erzeugt aus den SVG-Dateien */
export const kachel = ({ farbwelt, zeichnung }: Pick<Gestaltung, 'farbwelt' | 'zeichnung'>) =>
  kacheln[`/src/assets/zeichnungen/kacheln/${zeichnung.toLowerCase()}-${farbwelt.toLowerCase()}.webp`]!
