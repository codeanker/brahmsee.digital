import { computed, type Ref } from 'vue'

import { tageVon } from '@/helpers/naechte'
import { naechteVon } from '@codeanker/api'

export type Zeitraum = { anreise: Date; abreise: Date; naechte: Date[] }

/** Anreise, Abreise und die Übernachtungen dazwischen für Auswahllisten und Kacheln */
export function useZeitraum(zeitraum: Ref<Zeitraum>, naechte: () => Date[]) {
  const tage = computed(() => tageVon(naechte()))

  /** Mit einem neuen Zeitraum schläft die Person jede Nacht dazwischen hier */
  const setze = (anreise: Date, abreise: Date) =>
    (zeitraum.value = { anreise, abreise, naechte: naechteVon(anreise, abreise) })
  const anreise = computed({
    get: () => zeitraum.value.anreise.getTime(),
    set: (wert) => setze(new Date(wert), zeitraum.value.abreise),
  })
  const abreise = computed({
    get: () => zeitraum.value.abreise.getTime(),
    set: (wert) => setze(zeitraum.value.anreise, new Date(wert)),
  })
  /** Eine Nacht außerhalb des Zeitraums erweitert ihn */
  const schlaeft = computed({
    get: () => zeitraum.value.naechte,
    set: (gewaehlt) => {
      const [erste, letzte] = [gewaehlt[0], gewaehlt.at(-1)]
      const morgen = letzte && tage.value[tage.value.findIndex((tag) => tag.getTime() === letzte.getTime()) + 1]
      zeitraum.value = {
        anreise: erste && erste < zeitraum.value.anreise ? erste : zeitraum.value.anreise,
        abreise: morgen && morgen > zeitraum.value.abreise ? morgen : zeitraum.value.abreise,
        naechte: gewaehlt,
      }
    },
  })
  return { tage, anreise, abreise, schlaeft }
}
