import { useMutation, useQueryClient } from '@tanstack/vue-query'
import type { Ref } from 'vue'
import { toast } from 'vue-sonner'

import { apiClient } from '@/api'
import type { RouterInput } from '@codeanker/api'
import { errorMessage } from './useVeranstaltungPatch'

/** Fragen & Antworten einer Ausschreibung anlegen, ändern, sortieren und löschen */
export function useFragen(unterveranstaltungId: Ref<string>) {
  const queryClient = useQueryClient()
  const reload = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ['marketing'] }),
      queryClient.invalidateQueries({ queryKey: ['oeffentlich'] }),
    ])
  const fail = (text: string) => (error: Error) => toast.error(errorMessage(error, text))

  const save = useMutation({
    mutationFn: ({ id, faq }: { id?: string; faq: RouterInput['faq']['create']['faq'] }) =>
      id
        ? apiClient.faq.update.mutate({ id, unterveranstaltungId: unterveranstaltungId.value, faq })
        : apiClient.faq.create.mutate({ unterveranstaltungId: unterveranstaltungId.value, faq }),
    onSuccess: async (_, { id }) => {
      await reload()
      toast.success(id ? 'Frage gespeichert' : 'Frage angelegt')
    },
    onError: fail('Die Frage konnte nicht gespeichert werden.'),
  })

  const remove = useMutation({
    mutationFn: (id: string) => apiClient.faq.delete.mutate(id),
    onSuccess: async () => {
      await reload()
      toast.success('Frage gelöscht')
    },
    onError: fail('Die Frage konnte nicht gelöscht werden.'),
  })

  const order = useMutation({
    mutationFn: (ids: string[]) =>
      apiClient.faq.order.mutate({ unterveranstaltungId: unterveranstaltungId.value, ids }),
    onError: fail('Die Reihenfolge konnte nicht gespeichert werden.'),
    onSettled: reload,
  })

  return { save, remove, order }
}
