/**
 * Rechnet mit dem Zeitraum, den jemand aus der Crew vor Ort ist. Die Datei hängt nur von Typen ab, weil das Frontend sie
 * mitbenutzt.
 */
import type { MahlzeitType } from '@prisma/client'

const tag = 24 * 60 * 60 * 1000

export type Aufenthalt = { anreise: Date | null; abreise: Date | null; naechte: readonly Date[] }
type Mahlzeit = { id: string; type: MahlzeitType; date: Date }

/** Alle Nächte eines Zeitraums. Eine Nacht zählt zu dem Tag, an dem sie beginnt. */
export function naechteVon(beginn: Date, ende: Date) {
  const anzahl = Math.max(0, Math.round((ende.getTime() - beginn.getTime()) / tag))
  return Array.from({ length: anzahl }, (_, i) => new Date(beginn.getTime() + i * tag))
}

/** Erster und letzter Tag vor Ort. Ohne eigene Angabe ergeben sie sich aus den Übernachtungen. */
export function vorOrt({ anreise, abreise, naechte }: Aufenthalt): { von: Date; bis: Date } | null {
  const zeiten = naechte.map((nacht) => nacht.getTime())
  const von = anreise?.getTime() ?? (zeiten.length > 0 ? Math.min(...zeiten) : abreise?.getTime())
  const bis = abreise?.getTime() ?? (zeiten.length > 0 ? Math.max(...zeiten) + tag : von)
  return von === undefined || bis === undefined ? null : { von: new Date(von), bis: new Date(bis) }
}

const stunde: Record<MahlzeitType, number> = { FRUEHSTUECK: 8, MITTAGESSEN: 12, ABENDESSEN: 18 }
const zeitpunkt = ({ type, date }: Mahlzeit) => date.getTime() + (stunde[type] / 24) * tag

/**
 * Vorbelegung der Mahlzeiten: Abendessen am Anreisetag bis Frühstück am Abreisetag. Wer nur tagsüber hilft, isst
 * mittags mit.
 */
export function vorbelegteMahlzeiten(mahlzeiten: readonly Mahlzeit[], aufenthalt: Aufenthalt): string[] {
  const zeitraum = vorOrt(aufenthalt)
  if (zeitraum === null) return []
  const von = zeitraum.von.getTime()
  const bis = zeitraum.bis.getTime()
  return mahlzeiten
    .filter((mahlzeit) =>
      aufenthalt.naechte.length === 0
        ? mahlzeit.type === 'MITTAGESSEN' && von <= mahlzeit.date.getTime() && mahlzeit.date.getTime() <= bis
        : von + (stunde.ABENDESSEN / 24) * tag <= zeitpunkt(mahlzeit) &&
          zeitpunkt(mahlzeit) <= bis + (stunde.FRUEHSTUECK / 24) * tag
    )
    .map(({ id }) => id)
}

/** Mahlzeiten, die von der Vorbelegung abweichen */
export function vonHandGeaendert(mahlzeiten: readonly Mahlzeit[], aufenthalt: Aufenthalt, gewaehlt: readonly string[]) {
  const vorbelegt = new Set(vorbelegteMahlzeiten(mahlzeiten, aufenthalt))
  const aktuell = new Set(gewaehlt)
  return mahlzeiten.filter(({ id }) => vorbelegt.has(id) !== aktuell.has(id)).map(({ id }) => id)
}

/** Mahlzeiten nach einem neuen Zeitraum. Einzelne Änderungen bleiben, solange die Person an dem Tag noch da ist. */
export function mahlzeitenNachWechsel(
  mahlzeiten: readonly Mahlzeit[],
  { vorher, nachher, gewaehlt }: { vorher: Aufenthalt; nachher: Aufenthalt; gewaehlt: readonly string[] }
): string[] {
  const zeitraum = vorOrt(nachher)
  if (zeitraum === null) return []
  const geaendert = new Set(vonHandGeaendert(mahlzeiten, vorher, gewaehlt))
  const aktuell = new Set(gewaehlt)
  const vorbelegt = new Set(vorbelegteMahlzeiten(mahlzeiten, nachher))
  return mahlzeiten
    .filter(({ id, date }) =>
      geaendert.has(id) && zeitraum.von <= date && date <= zeitraum.bis ? aktuell.has(id) : vorbelegt.has(id)
    )
    .map(({ id }) => id)
}

type Schlaefer = { id: string; bett: number | null; naechte: readonly Date[] }

/**
 * Verteilt die Personen eines Raums auf seine Betten. Ein Bett geht nacheinander an mehrere, wenn sich die Nächte nicht
 * überschneiden. Feste Betten gelten zuerst, alle anderen bekommen das erste Bett, das in ihren Nächten frei ist.
 */
export function verteileBetten<T extends Schlaefer>(anzahl: number, personen: readonly T[]) {
  const betten = Array.from({ length: anzahl }, (): { personen: T[]; naechte: Set<number> } => ({
    personen: [],
    naechte: new Set(),
  }))
  const ohneBett: T[] = []
  const lege = (person: T, bett: (typeof betten)[number] | undefined) => {
    if (bett === undefined || person.naechte.some((nacht) => bett.naechte.has(nacht.getTime()))) return false
    bett.personen.push(person)
    for (const nacht of person.naechte) bett.naechte.add(nacht.getTime())
    return true
  }
  const beginn = ({ naechte }: T) => Math.min(...naechte.map((nacht) => nacht.getTime()))

  const schlafen = personen.filter(({ naechte }) => naechte.length > 0)
  const offen = schlafen.filter((person) => person.bett === null || !lege(person, betten[person.bett - 1]))
  // Wer länger bleibt, kommt bei gleicher Anreise zuerst dran. Sonst bleiben am Ende mehr Lücken.
  for (const person of offen.sort((a, b) => beginn(a) - beginn(b) || b.naechte.length - a.naechte.length)) {
    if (!betten.some((bett) => lege(person, bett))) ohneBett.push(person)
  }
  for (const bett of betten) bett.personen.sort((a, b) => beginn(a) - beginn(b))
  return { betten: betten.map((bett) => bett.personen), ohneBett }
}
