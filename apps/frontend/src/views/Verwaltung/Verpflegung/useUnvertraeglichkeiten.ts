import { computed, type Ref } from 'vue'
import { useRoute } from 'vue-router'

import {
  EssgewohnheitMapping,
  filtereUnvertraeglich,
  leseUnvertraeglichFilter,
  OHNE_ESSENSORT,
  type Essgewohnheit,
} from '@codeanker/api'
import { artNamen, ohneSpalten, tage, type Verpflegung } from './rechnen'

/** Personen mit Unverträglichkeiten, gefiltert nach den Angaben in der Adresse */
export function useUnvertraeglichkeiten(verpflegung: Ref<Verpflegung | undefined>) {
  const route = useRoute()
  const filter = computed(() => leseUnvertraeglichFilter(route.query))
  const alle = computed(() => verpflegung.value?.betroffene ?? [])
  const treffer = computed(() => filtereUnvertraeglich(alle.value, filter.value))

  const mahlzeiten = computed(() =>
    tage(verpflegung.value?.mahlzeiten ?? []).flatMap(({ kurz, mahlzeiten }) =>
      mahlzeiten.map(({ id, type }) => ({ value: id, label: `${kurz}, ${artNamen[type]}` }))
    )
  )
  const gliederungen = computed(() =>
    (verpflegung.value?.gruppen ?? [])
      .filter(({ id }) => alle.value.some(({ gruppeId }) => gruppeId === id))
      .map(({ id, name }) => ({ value: id, label: name }))
  )
  const essensorte = computed(() => [
    ...(verpflegung.value?.orte ?? []).map(({ id, name }) => ({ value: id, label: name })),
    { value: OHNE_ESSENSORT, label: 'Ohne Essensort' },
  ])
  const ernaehrung = (Object.keys(EssgewohnheitMapping) as Essgewohnheit[]).map((value) => ({
    value,
    label: EssgewohnheitMapping[value].human,
  }))

  /** Gesetzte Filter als Text für den Ausdruck */
  const beschreibung = computed(() => {
    const { art, mahlzeit, gliederung, ernaehrung: essen, essensort, suche } = filter.value
    const namen = (optionen: { value: string; label: string }[], werte: string[]) =>
      optionen.filter(({ value }) => werte.includes(value)).map(({ label }) => label)
    return [
      ...ohneSpalten.filter((spalte) => spalte.art === art).map(({ name }) => name),
      ...namen(mahlzeiten.value, mahlzeit ? [mahlzeit] : []),
      ...namen(gliederungen.value, gliederung),
      ...namen(ernaehrung, essen),
      ...namen(essensorte.value, essensort),
      ...(suche ? [`„${suche}“`] : []),
    ].join(', ')
  })

  return { filter, alle, treffer, mahlzeiten, gliederungen, essensorte, ernaehrung, beschreibung }
}
