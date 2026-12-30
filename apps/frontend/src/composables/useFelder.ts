import { useMutation, useQueryClient } from '@tanstack/vue-query'
import type { Ref } from 'vue'
import { toast } from 'vue-sonner'

import { apiClient } from '@/api'
import { toFeldData, type FeldEntity, type FeldForm } from '@/components/CustomFields/feldForm'
import { errorMessage } from './useVeranstaltungPatch'

export const felderKey = 'customFields'

/** Eigene Felder einer Veranstaltung oder Ausschreibung anlegen, ändern, sortieren und löschen */
export function useFelder(entity: FeldEntity, entityId: Ref<string>) {
  const queryClient = useQueryClient()
  const reload = () => queryClient.invalidateQueries({ queryKey: [felderKey] })
  const fail = (text: string) => (error: Error) => toast.error(errorMessage(error, text))

  const save = useMutation({
    mutationFn: async ({ fieldId, form }: { fieldId?: string; form: FeldForm }) => {
      const data = toFeldData(form)
      if (fieldId) return apiClient.customFields.update.mutate({ fieldId, data })
      return entity === 'veranstaltung'
        ? apiClient.customFields.veranstaltungCreate.mutate({ type: 'new', veranstaltungId: entityId.value, data })
        : apiClient.customFields.unterveranstaltungCreate.mutate({ unterveranstaltungId: entityId.value, data })
    },
    onSuccess: async (_, { fieldId }) => {
      await reload()
      toast.success(fieldId ? 'Feld gespeichert' : 'Feld angelegt')
    },
    onError: fail('Das Feld konnte nicht gespeichert werden.'),
  })

  const remove = useMutation({
    mutationFn: (fieldId: string) =>
      entity === 'veranstaltung'
        ? apiClient.customFields.veranstaltungDelete.mutate({ veranstaltungId: entityId.value, fieldId })
        : apiClient.customFields.unterveranstaltungDelete.mutate({ unterveranstaltungId: entityId.value, fieldId }),
    onSuccess: async () => {
      await reload()
      toast.success('Feld gelöscht')
    },
    onError: fail('Das Feld konnte nicht gelöscht werden.'),
  })

  const order = useMutation({
    mutationFn: (fields: string[]) =>
      entity === 'veranstaltung'
        ? apiClient.customFields.veranstaltungOrder.mutate({ veranstaltungId: entityId.value, fields })
        : apiClient.customFields.unterveranstaltungOrder.mutate({ unterveranstaltungId: entityId.value, fields }),
    onError: fail('Die Reihenfolge konnte nicht gespeichert werden.'),
    // Nach einem Fehler steht so wieder die gespeicherte Reihenfolge da
    onSettled: reload,
  })

  return { save, remove, order }
}
