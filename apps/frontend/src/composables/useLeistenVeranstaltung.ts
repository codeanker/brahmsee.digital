import { useQuery } from '@tanstack/vue-query'
import { useLocalStorage } from '@vueuse/core'
import { computed, watch } from 'vue'

import { apiClient } from '@/api'
import { loggedInAccount } from '@/composables/useAuthentication'
import { dayjs } from '@codeanker/helpers'
import { useAktiveVeranstaltung } from './useAktiveVeranstaltung'

/**
 * Veranstaltung, auf die sich die Leiste am unteren Rand bezieht: die geöffnete, sonst die zuletzt geöffnete,
 * sonst die nächste, die noch nicht vorbei ist.
 */
export function useLeistenVeranstaltung() {
  const { veranstaltungId } = useAktiveVeranstaltung()
  const zuletzt = useLocalStorage<string>('letzteVeranstaltung', '')
  watch(veranstaltungId, (id) => id && (zuletzt.value = id), { immediate: true })

  const { data: veranstaltungen } = useQuery({
    queryKey: ['veranstaltung', 'list'],
    queryFn: () => apiClient.veranstaltung.list.query(),
  })

  return computed(() => {
    // Ohne eigene Ausschreibung hat eine Gliederung dort nichts zu öffnen
    const alle = (veranstaltungen.value ?? []).filter(
      ({ unterveranstaltungen }) => loggedInAccount.value?.role === 'ADMIN' || unterveranstaltungen.length > 0
    )
    const naechste = [...alle]
      .filter(({ entwurf, ende }) => !entwurf && !dayjs().isAfter(ende, 'day'))
      .sort((a, b) => dayjs(a.beginn).valueOf() - dayjs(b.beginn).valueOf())[0]
    return alle.find(({ id }) => id === veranstaltungId.value) ?? alle.find(({ id }) => id === zuletzt.value) ?? naechste
  })
}
