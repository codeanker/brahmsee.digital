import { apiClient } from '@/api'
import { loggedInAccount } from '@/composables/useAuthentication'
import { useQuery } from '@tanstack/vue-query'
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'

/**
 * Name der gerade geöffneten Veranstaltung.
 * Liegt auf Modulebene, damit auch die Breadcrumbs in den Routen darauf zugreifen können.
 */
export const aktiveVeranstaltungName = ref<string>()
export const aktiveVeranstaltungId = ref<string>()

/**
 * Ermittelt die Veranstaltung, in der man sich gerade befindet.
 * Bei einer Ausschreibung ist das die dazugehörige Veranstaltung.
 */
export function useAktiveVeranstaltung() {
  const route = useRoute()

  const isAdmin = computed(() => loggedInAccount.value?.role === 'ADMIN')
  const unterveranstaltungId = computed(() => route.params.unterveranstaltungId as string | undefined)

  const { data: unterveranstaltung } = useQuery({
    queryKey: ['unterveranstaltung', 'veranstaltungId', unterveranstaltungId],
    queryFn: async () => {
      const result = await apiClient.unterveranstaltung.verwaltungGet.query({ id: unterveranstaltungId.value! })
      return { veranstaltungId: result.veranstaltung.id }
    },
    enabled: computed(() => isAdmin.value && !!unterveranstaltungId.value),
    staleTime: Infinity,
  })

  const veranstaltungId = computed<string | undefined>(() => {
    if (unterveranstaltungId.value) {
      return unterveranstaltung.value?.veranstaltungId
    }
    return (route.params.veranstaltungId as string | undefined) || undefined
  })

  const query = useQuery({
    queryKey: ['veranstaltung', 'verwaltungGet', veranstaltungId],
    meta: { seite: true },
    queryFn: () => apiClient.veranstaltung.verwaltungGet.query({ id: veranstaltungId.value! }),
    enabled: computed(() => isAdmin.value && !!veranstaltungId.value),
  })

  const veranstaltung = computed(() => (veranstaltungId.value ? query.data.value : undefined))

  watch(
    veranstaltung,
    (value) => {
      aktiveVeranstaltungName.value = value?.name
      aktiveVeranstaltungId.value = value?.id
    },
    { immediate: true }
  )

  return {
    veranstaltungId,
    veranstaltung,
  }
}
