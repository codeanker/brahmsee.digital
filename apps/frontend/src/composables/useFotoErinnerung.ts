import { useMutation, useQueryClient } from '@tanstack/vue-query'
import { toast } from 'vue-sonner'

import { apiClient } from '@/api'
import { mehrzahl } from '@/helpers/mehrzahl'
import type { AnmeldungScope } from './useAnmeldung'

/** Erinnert alle Anmeldungen ohne Foto in einem Bereich */
export function useFotoErinnerung() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (scope: AnmeldungScope) => apiClient.anmeldung.fotoErinnerung.mutate({ scope }),
    onSuccess: ({ verschickt, ausgelassen }) =>
      verschickt > 0
        ? toast.success(`${mehrzahl(verschickt, 'Erinnerung', 'Erinnerungen')} verschickt`)
        : toast.info(`Alle ${ausgelassen} wurden in den letzten 24 Stunden schon erinnert.`),
    onError: () => toast.error('Die Erinnerungen konnten nicht verschickt werden.'),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['veranstaltung', 'uebersicht'] }),
  })
}
