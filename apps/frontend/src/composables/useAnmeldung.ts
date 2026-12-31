import type { RouterInput, RouterOutput } from '@codeanker/api'
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/vue-query'
import { computed } from 'vue'
import { useRoute, type RouteLocationRaw } from 'vue-router'

import { apiClient } from '@/api'
import { anmeldungenCountKey } from './useAnmeldungenCount'

export type AnmeldungScope = RouterInput['anmeldung']['detail']['scope']
export type AnmeldungDetail = RouterOutput['anmeldung']['detail']

/** Adresse einer Anmeldung in dem Bereich, in dem man sich gerade befindet */
export function anmeldungRoute(scope: AnmeldungScope, anmeldungId: string): RouteLocationRaw {
  switch (scope.type) {
    case 'veranstaltung':
      return {
        name: 'Verwaltung Veranstaltung Anmeldung',
        params: { veranstaltungId: scope.veranstaltungId, anmeldungId },
      }
    case 'unterveranstaltung':
      return {
        name: 'Ausschreibung Anmeldung',
        params: { unterveranstaltungId: scope.unterveranstaltungId, anmeldungId },
      }
    case 'own':
      return { name: 'Meine Anmeldung', params: { anmeldungId } }
  }
}

/**
 * Die geöffnete Anmeldung. Der Ausschnitt, in dem geblättert wird, ergibt sich aus der Adresse.
 */
export function useAnmeldung() {
  const route = useRoute()
  const queryClient = useQueryClient()

  const id = computed(() => route.params.anmeldungId as string)
  const scope = computed<AnmeldungScope>(() => {
    const { veranstaltungId, unterveranstaltungId } = route.params
    if (unterveranstaltungId) {
      return { type: 'unterveranstaltung', unterveranstaltungId: unterveranstaltungId as string }
    }
    return veranstaltungId ? { type: 'veranstaltung', veranstaltungId: veranstaltungId as string } : { type: 'own' }
  })

  const { data: anmeldung } = useQuery({
    queryKey: ['anmeldung', 'detail', id, scope],
    queryFn: () => apiClient.anmeldung.detail.query({ anmeldungId: id.value, scope: scope.value }),
    enabled: computed(() => !!id.value),
    placeholderData: keepPreviousData,
    meta: { seite: true },
  })

  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ['anmeldung'] }),
      queryClient.invalidateQueries({ queryKey: [anmeldungenCountKey] }),
    ])

  return { id, scope, anmeldung, refresh }
}
