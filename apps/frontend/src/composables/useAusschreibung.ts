import { useQuery, useQueryClient } from '@tanstack/vue-query'
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'

import { apiClient } from '@/api'
import { anmeldungenCountKey } from '@/composables/useAnmeldungenCount'
import { loggedInAccount } from '@/composables/useAuthentication'

const ausschreibungKey = 'ausschreibung'

/** Name der Gliederung zur geöffneten Ausschreibung, für den Weg im Kopf der Seite */
export const aktiveAusschreibungName = ref<string>()

/**
 * Die gerade geöffnete Ausschreibung mit ihren Zahlen. Alle Bereiche der Seite teilen sich die Abfragen.
 */
export function useAusschreibung() {
  const route = useRoute()
  const queryClient = useQueryClient()

  const id = computed(() => route.params.unterveranstaltungId as string)
  const isAdmin = computed(() => loggedInAccount.value?.role === 'ADMIN')
  const enabled = computed(() => !!id.value)

  const { data: ausschreibung, error } = useQuery({
    queryKey: [ausschreibungKey, id, 'details'],
    meta: { seite: true },
    queryFn: () =>
      isAdmin.value
        ? apiClient.unterveranstaltung.verwaltungGet.query({ id: id.value })
        : apiClient.unterveranstaltung.gliederungGet.query({ id: id.value }),
    enabled,
  })

  watch(ausschreibung, (value) => (aktiveAusschreibungName.value = value?.gliederung.name), { immediate: true })

  const { data: summary } = useQuery({
    // Liegt unter dem Schlüssel der Zählung, damit ein neuer Status auch diese Zahlen auffrischt
    queryKey: [anmeldungenCountKey, 'ausschreibung', id],
    queryFn: () => apiClient.unterveranstaltung.summary.query({ id: id.value }),
    enabled,
  })

  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: [ausschreibungKey] }),
      queryClient.invalidateQueries({ queryKey: [anmeldungenCountKey] }),
    ])

  return { id, isAdmin, ausschreibung, summary, error, refresh }
}
