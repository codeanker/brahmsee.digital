import type { AppRouter } from '@codeanker/api'
import { QueryClient } from '@tanstack/vue-query'
import { TRPCClientError } from '@trpc/client'

// Lehnt der Server eine Anfrage ab, ändert eine Wiederholung nichts. Nur andere Fehler werden wiederholt.
function retry(failureCount: number, error: Error) {
  const status = error instanceof TRPCClientError ? (error as TRPCClientError<AppRouter>).data?.httpStatus : undefined
  const abgelehnt = status !== undefined && status >= 400 && status < 500
  return !abgelehnt && failureCount < 3
}

export const queryClient = new QueryClient({ defaultOptions: { queries: { retry } } })
