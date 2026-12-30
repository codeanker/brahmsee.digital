import { useQuery } from '@tanstack/vue-query'
import { computed } from 'vue'

import { apiClient } from '@/api'
import type { Unvertraeglichkeit } from '@codeanker/api'
import { useAktiveVeranstaltung } from '@/composables/useAktiveVeranstaltung'

/** Mengen und Schichten der geöffneten Veranstaltung. Eine Gliederung bekommt vom Server nur ihre eigenen Zahlen. */
export function useVerpflegung() {
  const { veranstaltungId, darfHier } = useAktiveVeranstaltung()
  const query = useQuery({
    queryKey: ['verpflegung', 'get', veranstaltungId],
    queryFn: () => apiClient.verpflegung.get.query({ veranstaltungId: veranstaltungId.value! }),
    enabled: computed(() => !!veranstaltungId.value),
    meta: { seite: true },
  })
  const verpflegung = query.data
  /** Reiter „Unverträglichkeiten“ mit gesetztem Filter, ohne Recht auf die Namen gibt es kein Ziel */
  const unvertraeglich = (filter: { art?: Unvertraeglichkeit; mahlzeit?: string; gliederung?: string } = {}) =>
    verpflegung.value?.namenSichtbar
      ? { name: 'Verpflegung Unverträglichkeiten', params: { veranstaltungId: veranstaltungId.value }, query: filter }
      : undefined
  return { veranstaltungId, verpflegung, query, unvertraeglich, bearbeitbar: computed(() => darfHier('verpflegung.bearbeiten')) }
}
