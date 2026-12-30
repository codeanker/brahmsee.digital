import type { RouterInput } from '@codeanker/api'
import { useMutation, useQueryClient } from '@tanstack/vue-query'
import { TRPCClientError } from '@trpc/client'
import { toast } from 'vue-sonner'

import { apiClient } from '@/api'

/** Meldung des Servers, falls er eine verständliche geschickt hat */
export function errorMessage(error: unknown, fallback: string, codes = ['BAD_REQUEST']): string {
  return error instanceof TRPCClientError && codes.includes(error.data?.code) && !error.message.startsWith('[')
    ? error.message
    : fallback
}

/** Speichert Einstellungen der Veranstaltung und lädt danach alles neu, was davon abhängt */
export function useVeranstaltungPatch() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: RouterInput['veranstaltung']['verwaltungPatch']) =>
      apiClient.veranstaltung.verwaltungPatch.mutate(input),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['veranstaltung'] })
      toast.success('Änderungen gespeichert')
    },
    onError: (error) => toast.error(errorMessage(error, 'Die Änderungen konnten nicht gespeichert werden.')),
  })
}
