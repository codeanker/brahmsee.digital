import { useQuery } from '@tanstack/vue-query'
import { computed } from 'vue'
import { useRoute } from 'vue-router'

import { apiClient } from '@/api'

/** E-Mails, die bei einem Anlass von selbst rausgehen, mit dem Text dieser Veranstaltung */
export function useAutomatische() {
  const route = useRoute()
  const veranstaltungId = computed(() => route.params.veranstaltungId as string)
  const { data } = useQuery({
    queryKey: ['email', 'automatische', veranstaltungId],
    queryFn: () => apiClient.email.automatische.query({ veranstaltungId: veranstaltungId.value }),
    meta: { seite: true },
  })
  return { veranstaltungId, data }
}
