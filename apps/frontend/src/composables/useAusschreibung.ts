import { useQuery, useQueryClient } from '@tanstack/vue-query'
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'

import { apiClient } from '@/api'
import { anmeldungenCountKey } from '@/composables/useAnmeldungenCount'
import { darf, verwaltetVeranstaltung, type RechtOderIrgendeins } from '@/composables/useRechte'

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
  const enabled = computed(() => !!id.value)

  const { data: ausschreibung, error } = useQuery({
    queryKey: [ausschreibungKey, id, 'details'],
    meta: { seite: true },
    queryFn: () => apiClient.unterveranstaltung.verwaltungGet.query({ id: id.value }),
    enabled,
  })

  /** Mit einer Rolle in der Veranstaltung liegt die Ausschreibung in ihr, für die Gliederung ist sie die Veranstaltung */
  const verwaltend = computed(() => verwaltetVeranstaltung(ausschreibung.value?.veranstaltung.id))
  const darfHier = (recht: RechtOderIrgendeins) =>
    darf(recht, {
      veranstaltungId: ausschreibung.value?.veranstaltung.id,
      gliederungId: ausschreibung.value?.gliederung.id,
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

  return { id, verwaltend, darfHier, ausschreibung, summary, error, refresh }
}
