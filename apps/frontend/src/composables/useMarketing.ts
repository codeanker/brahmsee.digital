import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { toast } from 'vue-sonner'

import { apiClient } from '@/api'
import type { RouterInput, RouterOutput } from '@codeanker/api'
import { useAusschreibung } from './useAusschreibung'
import { errorMessage } from './useVeranstaltungPatch'

export type Marketingseite = RouterOutput['unterveranstaltung']['marketingGet']

/** Marketingseite der geöffneten Ausschreibung zum Bearbeiten */
export function useMarketing() {
  const route = useRoute()
  const queryClient = useQueryClient()
  const { refresh, ausschreibung } = useAusschreibung()
  const id = computed(() => route.params.unterveranstaltungId as string)

  const { data: seite } = useQuery({
  meta: { seite: true },
    queryKey: ['marketing', id],
    queryFn: () => apiClient.unterveranstaltung.marketingGet.query({ id: id.value }),
    enabled: computed(() => !!id.value),
  })

  const reload = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ['marketing'] }),
      queryClient.invalidateQueries({ queryKey: ['oeffentlich'] }),
      refresh(),
    ])

  const { mutate: speichern, isPending } = useMutation({
    mutationFn: ({ data }: { data: RouterInput['unterveranstaltung']['marketingPatch']['data']; meldung: string }) =>
      apiClient.unterveranstaltung.marketingPatch.mutate({ id: id.value, data }),
    onSuccess: async (_, { meldung }) => {
      await reload()
      toast.success(meldung)
    },
    onError: (error) => toast.error(errorMessage(error, 'Die Änderungen konnten nicht gespeichert werden.')),
  })

  /** Leer, solange an der Veranstaltung keine Adresse der Webseite steht */
  const link = computed(() => {
    const hostname = ausschreibung.value?.veranstaltung.hostname?.hostname
    return hostname ? `https://${hostname}/ausschreibung/${id.value}` : ''
  })

  return { id, seite, ausschreibung, link, speichern, isPending, reload }
}
