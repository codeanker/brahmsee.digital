import { useQuery } from '@tanstack/vue-query'
import { computed } from 'vue'

import { apiClient } from '@/api'
import { useAktiveVeranstaltung } from '@/composables/useAktiveVeranstaltung'

/** Mengen und Schichten der geöffneten Veranstaltung. Eine Gliederung bekommt vom Server nur ihre eigenen Zahlen. */
export function useVerpflegung() {
  const { veranstaltungId, darfHier } = useAktiveVeranstaltung()
  const { data } = useQuery({
    queryKey: ['verpflegung', 'get', veranstaltungId],
    queryFn: () => apiClient.verpflegung.get.query({ veranstaltungId: veranstaltungId.value! }),
    enabled: computed(() => !!veranstaltungId.value),
    meta: { seite: true },
  })
  return { veranstaltungId, verpflegung: data, bearbeitbar: computed(() => darfHier('verpflegung.bearbeiten')) }
}
