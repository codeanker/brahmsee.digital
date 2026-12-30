import { useQuery } from '@tanstack/vue-query'
import { computed } from 'vue'
import { useRoute } from 'vue-router'

import { apiClient } from '@/api'
import type { RouterOutput } from '@codeanker/api'

export type OeffentlicheAusschreibung = RouterOutput['unterveranstaltung']['publicGet']

const uuid = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i

/** Die Ausschreibung aus der Adresse, wie sie jeder ohne Login sieht */
export function useOeffentlicheAusschreibung() {
  const route = useRoute()
  const id = computed(() => route.params.unterveranstaltungId as string)
  // Der Anmeldelink oder der Zugang zur eigenen Anmeldung öffnet auch eine Seite, die noch nicht veröffentlicht ist
  const token = computed(() => {
    const wert = route.query.token ?? route.query.accessToken
    return typeof wert === 'string' && uuid.test(wert) ? wert : undefined
  })
  const { data: ausschreibung, isError } = useQuery({
    queryKey: ['oeffentlich', 'ausschreibung', id, token],
    queryFn: () => apiClient.unterveranstaltung.publicGet.query({ id: id.value, token: token.value }),
    enabled: computed(() => !!id.value),
    // Eine falsche Adresse wird durch Wiederholen nicht richtig
    retry: false,
  })
  return { id, ausschreibung, isError }
}
