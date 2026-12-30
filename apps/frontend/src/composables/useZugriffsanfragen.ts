import { useQuery } from '@tanstack/vue-query'

import { apiClient } from '@/api'

/** Offene Anfragen, über die der Account entscheiden darf */
export function useZugriffsanfragen() {
  return useQuery({
    queryKey: ['zugriffsanfragen'],
    queryFn: async () => {
      const { data } = await apiClient.access.listAllGliederungAdminRequests.query({
        filter: { confirmed: false },
        pagination: { pageIndex: 0, pageSize: 50 },
      })
      return data.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
    },
  })
}
