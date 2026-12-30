import { useQuery } from '@tanstack/vue-query'
import { computed } from 'vue'
import { useRoute } from 'vue-router'

import { apiClient } from '@/api'
import type { RouterOutput } from '@codeanker/api'

export type OeffentlicheAusschreibung = RouterOutput['unterveranstaltung']['publicGet']

/** Die Ausschreibung aus der Adresse, wie sie jeder ohne Login sieht */
export function useOeffentlicheAusschreibung() {
  const route = useRoute()
  const id = computed(() => route.params.unterveranstaltungId as string)
  const { data: ausschreibung, isError } = useQuery({
    queryKey: ['oeffentlich', 'ausschreibung', id],
    queryFn: () => apiClient.unterveranstaltung.publicGet.query({ id: id.value }),
    enabled: computed(() => !!id.value),
    // Eine falsche Adresse wird durch Wiederholen nicht richtig
    retry: false,
  })
  return { id, ausschreibung, isError }
}
