import { useQuery } from '@tanstack/vue-query'
import { computed } from 'vue'

import { apiClient } from '@/api'
import { useAktiveVeranstaltung } from '@/composables/useAktiveVeranstaltung'
import type { RouterOutput } from '@codeanker/api'

export type Tshirts = NonNullable<RouterOutput['tshirt']['get']>
export type Groesse = Tshirts['groessen'][number]
export type Buchung = Tshirts['buchungen'][number]
export type Fenster = { art: 'bestellung'; buchung?: Buchung } | { art: 'verkauf' | 'zaehlung' | 'buchungen' | 'druckerei' }

/** Größen, Gruppen und Buchungen der geöffneten Veranstaltung. Alle Reiter rechnen damit. */
export function useTshirts() {
  const { veranstaltungId, darfHier } = useAktiveVeranstaltung()
  const { data, dataUpdatedAt } = useQuery({
    queryKey: ['tshirt', 'get', veranstaltungId],
    queryFn: () => apiClient.tshirt.get.query({ veranstaltungId: veranstaltungId.value! }),
    enabled: computed(() => !!veranstaltungId.value),
    meta: { seite: true },
  })
  return { veranstaltungId, tshirts: data, stand: dataUpdatedAt, darfHier, bearbeitbar: computed(() => darfHier('tshirts.bearbeiten')) }
}

/** Kinder und Erwachsene getrennt, ohne leere Abschnitte */
export function nachAlter<T extends { groesse: { kinder: boolean } }>(zeilen: readonly T[]) {
  return [
    { name: 'Kinder', zeilen: zeilen.filter(({ groesse }) => groesse.kinder) },
    { name: 'Erwachsene', zeilen: zeilen.filter(({ groesse }) => !groesse.kinder) },
  ].filter(({ zeilen }) => zeilen.length > 0)
}

/** Summe einer Spalte */
export const spalte = <K extends string>(zeilen: readonly Record<K, number>[], feld: K) =>
  zeilen.reduce((n, zeile) => n + zeile[feld], 0)
