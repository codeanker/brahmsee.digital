import type { RouterOutput } from '@codeanker/api'

type Ausschreibung = Pick<RouterOutput['unterveranstaltung']['verwaltungGet'], 'type' | 'veranstaltung'>

/** Fragen, die das Formular immer stellt, ohne dass jemand sie als Feld anlegt */
export function festeFelder({ type, veranstaltung }: Ausschreibung) {
  return [
    ...(type === 'CREW'
      ? [
          { name: 'Übernachtung von bis', typ: 'Zeitraum', pflicht: 'Ja', nurCrew: true },
          { name: 'Mahlzeiten', typ: 'Auswahl je Tag', pflicht: 'Nein', nurCrew: true },
        ]
      : []),
    ...(veranstaltung.tshirts?.aktiv
      ? [{ name: 'T-Shirt-Größe', typ: 'Auswahl aus einer Liste', pflicht: 'Ja', nurCrew: false }]
      : []),
  ]
}
