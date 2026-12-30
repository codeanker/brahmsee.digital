import { useQuery } from '@tanstack/vue-query'
import { computed } from 'vue'

import { apiClient } from '@/api'
import { useAktiveVeranstaltung } from '@/composables/useAktiveVeranstaltung'

/** Der Plan der geöffneten Veranstaltung. Alle Reiter teilen sich dieselbe Abfrage. */
export function useUnterbringung() {
  const { veranstaltung, veranstaltungId, darfHier } = useAktiveVeranstaltung()
  const query = useQuery({
    queryKey: ['unterbringung', 'get', veranstaltungId],
    queryFn: () => apiClient.unterbringung.get.query({ veranstaltungId: veranstaltungId.value! }),
    enabled: computed(() => !!veranstaltungId.value),
    meta: { seite: true },
  })
  return {
    veranstaltung,
    veranstaltungId,
    query,
    plan: query.data,
    bearbeitbar: computed(() => darfHier('unterbringung.bearbeiten')),
  }
}
