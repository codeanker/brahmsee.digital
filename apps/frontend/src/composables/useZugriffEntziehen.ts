import { useMutation, useQueryClient } from '@tanstack/vue-query'
import { toast } from 'vue-sonner'

import { apiClient } from '@/api'
import { errorMessage } from './useVeranstaltungPatch'

/** Nimmt einem Account den Zugriff auf eine Gliederung */
export function useZugriffEntziehen() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (requestId: number) =>
      apiClient.access.requestGliederungAdminDecide.mutate({ requestId, decision: false }),
    onSuccess: async () => {
      toast.success('Zugriff entzogen')
      await Promise.all(['account', 'gliederung'].map((key) => queryClient.invalidateQueries({ queryKey: [key] })))
    },
    onError: (error) => toast.error(errorMessage(error, 'Der Zugriff konnte nicht entzogen werden.')),
  })
}
