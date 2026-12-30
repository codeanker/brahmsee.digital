import { useQuery } from '@tanstack/vue-query'
import { computed } from 'vue'

import { apiClient } from '@/api'
import { useAusschreibung } from './useAusschreibung'
import { felderKey, useFelder } from './useFelder'

/** Fragen im Anmeldeformular der geöffneten Ausschreibung, vom Landesverband und eigene */
export function useAusschreibungFelder() {
  const { id } = useAusschreibung()

  const { data: felder } = useQuery({
    queryKey: [felderKey, 'unterveranstaltung', id],
    queryFn: () => apiClient.customFields.list.query({ entity: 'unterveranstaltung', entityId: id.value }),
  })
  const eigeneFelder = computed(() => felder.value?.filter((feld) => feld.unterveranstaltungId !== null) ?? [])

  return { felder, eigeneFelder, ...useFelder('unterveranstaltung', id) }
}
