import { useQueryClient } from '@tanstack/vue-query'

/** Lädt nach einer Änderung alles neu, was Rollen zeigt */
export function useRollenAenderung() {
  const queryClient = useQueryClient()
  return () =>
    Promise.all(
      ['rolle', 'zugriffsanfragen', 'account', 'gliederung', 'veranstaltung'].map((key) =>
        queryClient.invalidateQueries({ queryKey: [key] })
      )
    )
}
