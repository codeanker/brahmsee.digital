import { QueryCache, QueryClient } from '@tanstack/vue-query'

import { httpStatus, meldeSeitenfehler } from '@/composables/useSeitenfehler'

// Lehnt der Server eine Anfrage ab, ändert eine Wiederholung nichts. Nur andere Fehler werden wiederholt.
function retry(failureCount: number, error: Error) {
  const status = httpStatus(error)
  const abgelehnt = status !== undefined && status >= 400 && status < 500
  return !abgelehnt && failureCount < 3
}

export const queryClient = new QueryClient({
  // Ohne Netz soll Speichern sofort einen Fehler melden und nicht still warten
  defaultOptions: { queries: { retry }, mutations: { networkMode: 'always' } },
  queryCache: new QueryCache({
    onError: (error, { meta, state }) => {
      if (meta?.seite && state.data === undefined) meldeSeitenfehler(error)
    },
  }),
})
