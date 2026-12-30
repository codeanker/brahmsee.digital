import { useQuery } from '@tanstack/vue-query'
import { useEventListener } from '@vueuse/core'
import { computed, ref } from 'vue'

import { apiClient } from '@/api'
import { useAktiveVeranstaltung } from '@/composables/useAktiveVeranstaltung'
import { useSpeichern } from '@/composables/useSpeichern'
import type { RouterInput } from '@codeanker/api'
import { gezogen, neuerZeitraum, type Abschnitt, type Person } from './rechnen'

/** Was sich mit der Crew ändert, zeigen auch andere Seiten */
export const crewLaedt = [['crew'], ['anmeldung'], ['verpflegung'], ['unterbringung']]

/** Die Planung der Crew. Alle Reiter teilen sich dieselbe Abfrage. */
export function useCrew() {
  const { veranstaltung, veranstaltungId, darfHier } = useAktiveVeranstaltung()
  const query = useQuery({
    queryKey: ['crew', 'get', veranstaltungId],
    queryFn: () => apiClient.crew.get.query({ veranstaltungId: veranstaltungId.value! }),
    enabled: computed(() => !!veranstaltungId.value),
    meta: { seite: true },
  })
  return {
    veranstaltung,
    veranstaltungId,
    darfHier,
    query,
    crew: query.data,
    bearbeitbar: computed(() => darfHier('crew.bearbeiten')),
  }
}

type Griff = { person: Person; abschnitt: Abschnitt; kante: 'anfang' | 'ende'; spalten: Element[] }

/**
 * Ändert die Planung und zieht Balken an ihren Enden. Dabei gilt eine Vorschau, bis der Server neu geantwortet hat.
 * Welche Nacht unter dem Zeiger liegt, sagen die Spaltenköpfe der Tabelle mit `data-nacht`.
 */
export function useCrewPlanung(naechte: Date[]) {
  const vorschau = ref<{ id: string; naechte: Date[] }>()
  const { mutate: aendern } = useSpeichern(
    (input: RouterInput['crew']['patch']) => apiClient.crew.patch.mutate(input),
    { laedt: crewLaedt, fehler: 'Die Planung konnte nicht gespeichert werden.' }
  )
  const patch = (anmeldungId: string, data: RouterInput['crew']['patch']['data']) =>
    aendern({ anmeldungId, data }, { onSettled: () => (vorschau.value = undefined) })

  const mitVorschau = (personen: Person[]) => {
    const neu = vorschau.value
    return neu ? personen.map((person) => (person.id === neu.id ? { ...person, naechte: neu.naechte } : person)) : personen
  }

  let griff: Griff | undefined
  function greifen(person: Person, abschnitt: Abschnitt, kante: Griff['kante'], event: PointerEvent) {
    if (event.button !== 0) return
    const spalten = [...(event.target as Element).closest('table')!.querySelectorAll('[data-nacht]')]
    griff = { person, abschnitt, kante, spalten }
  }
  useEventListener(window, 'pointermove', ({ clientX }) => {
    if (!griff) return
    const { person, abschnitt, kante, spalten } = griff
    const spalte = spalten.findIndex((kopf) => clientX < kopf.getBoundingClientRect().right)
    const ziel = spalte === -1 ? spalten.length - 1 : spalte
    vorschau.value = { id: person.id, naechte: gezogen(naechte, person.naechte, abschnitt, kante, ziel) }
  })
  useEventListener(window, ['pointerup', 'pointercancel'], () => {
    const neu = vorschau.value
    if (!griff) return
    const { person } = griff
    griff = undefined
    if (!neu) return
    // Nach dem Ziehen meldet der Browser noch einen Klick, der die Person nicht öffnen soll
    const klick = (event: Event) => event.stopPropagation()
    window.addEventListener('click', klick, { capture: true, once: true })
    setTimeout(() => window.removeEventListener('click', klick, { capture: true }))

    if (neu.naechte.map(Number).join() === person.naechte.map(Number).join()) vorschau.value = undefined
    else patch(person.id, { zeitraum: neuerZeitraum(person, neu.naechte) })
  })

  return { mitVorschau, greifen, patch }
}
