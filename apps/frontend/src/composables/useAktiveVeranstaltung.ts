import { apiClient } from '@/api'
import { darf, darfIrgendwo, verwaltetVeranstaltung, type RechtOderIrgendeins } from '@/composables/useRechte'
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

  const verwaltet = computed(() => darfIrgendwo('*'))
  const unterveranstaltungId = computed(() => route.params.unterveranstaltungId as string | undefined)

  const { data: unterveranstaltung } = useQuery({
    queryKey: ['unterveranstaltung', 'veranstaltungId', unterveranstaltungId],
    queryFn: async () => {
      const { veranstaltung, gliederung } = await apiClient.unterveranstaltung.verwaltungGet.query({
        id: unterveranstaltungId.value!,
      })
      return { veranstaltungId: veranstaltung.id, gliederungId: gliederung.id }
    },
    enabled: computed(() => verwaltet.value && !!unterveranstaltungId.value),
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
    enabled: computed(() => verwaltet.value && !!veranstaltungId.value),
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

  /** Sieht die ganze Veranstaltung und nicht nur die Ausschreibung der eigenen Gliederung */
  const verwaltend = computed(() => verwaltetVeranstaltung(veranstaltungId.value))
  const darfHier = (recht: RechtOderIrgendeins) =>
    darf(recht, {
      veranstaltungId: veranstaltungId.value,
      gliederungId: unterveranstaltungId.value ? unterveranstaltung.value?.gliederungId : undefined,
    })

  return {
    veranstaltungId,
    veranstaltung,
    verwaltend,
    darfHier,
  }
}
