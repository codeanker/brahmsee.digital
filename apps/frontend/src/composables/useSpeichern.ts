import { useMutation, useQueryClient, type QueryKey } from '@tanstack/vue-query'
import { toast } from 'vue-sonner'

import { errorMessage } from './useVeranstaltungPatch'

/** Ändert etwas auf dem Server, lädt danach neu, was davon abhängt, und meldet das Ergebnis */
export function useSpeichern<TInput = void, TOutput = unknown>(
  mutationFn: (input: TInput) => Promise<TOutput>,
  optionen: {
    laedt: QueryKey[]
    /** Meldung nach dem Speichern, ohne Text bleibt es still */
    erfolg?: string | ((output: TOutput, input: TInput) => string | undefined)
    fehler: string
    danach?: (output: TOutput, input: TInput) => void
  }
) {
  const queryClient = useQueryClient()
  const { laedt, erfolg, fehler, danach } = optionen
  return useMutation({
    mutationFn,
    onSuccess: async (output, input) => {
      await Promise.all(laedt.map((queryKey) => queryClient.invalidateQueries({ queryKey })))
      const text = typeof erfolg === 'function' ? erfolg(output, input) : erfolg
      if (text) toast.success(text)
      danach?.(output, input)
    },
    onError: (error) => toast.error(errorMessage(error, fehler)),
  })
}
