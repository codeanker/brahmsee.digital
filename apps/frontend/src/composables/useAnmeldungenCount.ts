import { apiClient } from '@/api'
import type { RouterInput } from '@codeanker/api'
import { useQuery } from '@tanstack/vue-query'
import { computed, toValue, type MaybeRefOrGetter } from 'vue'

type Scope = RouterInput['anmeldung']['count']['filter']

export const anmeldungenCountKey = 'anmeldungenCount'

/**
 * Anzahl der Anmeldungen je Status. Menü und Tabelle teilen sich dadurch dieselben Zahlen.
 */
export function useAnmeldungenCount(scope: MaybeRefOrGetter<Scope | undefined>) {
  return useQuery({
    queryKey: [anmeldungenCountKey, computed(() => toValue(scope))],
    queryFn: () => apiClient.anmeldung.count.query({ filter: toValue(scope)! }),
    enabled: computed(() => toValue(scope) !== undefined),
  })
}
