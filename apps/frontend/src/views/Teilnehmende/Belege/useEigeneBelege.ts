import type { RouterOutput } from '@codeanker/api'
import { useQuery } from '@tanstack/vue-query'
import { computed, shallowRef } from 'vue'

import { apiClient } from '@/api'

export type EigenerBeleg = RouterOutput['finanzen']['eigeneBelege']['belege'][number]

/** Gerade fotografiert oder ausgewählt. Hochgeladen wird erst beim Speichern. */
export const neueDatei = shallowRef<File>()

export function useEigeneBelege() {
  const { data } = useQuery({
    queryKey: ['finanzen', 'eigene'],
    queryFn: () => apiClient.finanzen.eigeneBelege.query(),
    meta: { seite: true },
  })
  const veranstaltungen = computed(() => data.value?.veranstaltungen ?? [])
  return { data, veranstaltungen }
}
