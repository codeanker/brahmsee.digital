import type { RouterOutput } from '@codeanker/api'

import { istIn } from '@/helpers/naechte'

export type Crew = RouterOutput['crew']['get']
export type Person = Crew['personen'][number]
export type Raum = Crew['haeuser'][number]['raeume'][number]

/** Ein Balken in der Tabelle: ab welcher Spalte und über wie viele Nächte er reicht */
export type Abschnitt = { start: number; laenge: number }

export const name = ({ person }: Person) => `${person.firstname} ${person.lastname}`

/** Zusammenhängende Übernachtungen. Wer zwischendurch zu Hause schläft, hat mehrere. */
export function abschnitte(alle: Date[], naechte: readonly Date[]): Abschnitt[] {
  const liste: Abschnitt[] = []
  alle.forEach((nacht, i) => {
    if (!istIn(naechte, nacht)) return
    const letzter = liste.at(-1)
    if (letzter && letzter.start + letzter.laenge === i) letzter.laenge++
    else liste.push({ start: i, laenge: 1 })
  })
  return liste
}

/** Übernachtungen, nachdem ein Ende des Balkens auf eine andere Nacht gezogen wurde. Mindestens eine Nacht bleibt. */
export function gezogen(
  alle: Date[],
  naechte: readonly Date[],
  { start, laenge }: Abschnitt,
  kante: 'anfang' | 'ende',
  spalte: number
): Date[] {
  const ende = start + laenge - 1
  const [von, bis] = kante === 'anfang' ? [Math.min(spalte, ende), ende] : [start, Math.max(spalte, start)]
  return alle.filter((nacht, i) => {
    const imBalken = i >= start && i <= ende
    return imBalken || (i >= von && i <= bis) ? i >= von && i <= bis : istIn(naechte, nacht)
  })
}

const tag = 24 * 60 * 60 * 1000

/** Der Zeitraum rückt mit, wenn sich die erste oder letzte Nacht geändert hat */
export function neuerZeitraum(person: Person, naechte: Date[]) {
  const [erste, letzte] = [naechte[0]!, naechte.at(-1)!]
  const [vorherErste, vorherLetzte] = [person.naechte[0], person.naechte.at(-1)]
  const gleich = (a: Date | undefined, b: Date) => a?.getTime() === b.getTime()
  return {
    anreise: gleich(vorherErste, erste) && person.anreise ? person.anreise : erste,
    abreise: gleich(vorherLetzte, letzte) && person.abreise ? person.abreise : new Date(letzte.getTime() + tag),
    naechte,
  }
}

export const inNacht = (personen: Person[], nacht: Date) => personen.filter(({ naechte }) => istIn(naechte, nacht)).length

/** Betten, die in der Nacht noch frei sind. Unter null fehlen welche. */
export const freieBetten = (raum: Raum, personen: Person[], nacht: Date) =>
  raum.betten - inNacht(personen.filter(({ raumId }) => raumId === raum.id), nacht)
