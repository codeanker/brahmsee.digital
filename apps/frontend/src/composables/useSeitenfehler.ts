import type { AppRouter } from '@codeanker/api'
import { TRPCClientError } from '@trpc/client'
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'

import { loggedInAccount } from '@/composables/useAuthentication'

const abgelehnteAdresse = ref<string>()

export function httpStatus(error: unknown) {
  return error instanceof TRPCClientError ? (error as TRPCClientError<AppRouter>).data?.httpStatus : undefined
}

/** Für Abfragen mit `meta: { seite: true }`: ohne ihr Ergebnis hat die Seite nichts zu zeigen */
export function meldeSeitenfehler(error: unknown) {
  const status = httpStatus(error)
  if (status !== undefined && status >= 400 && status < 500) abgelehnteAdresse.value = window.location.pathname
}

export function useSeitenfehler() {
  const route = useRoute()
  return computed(
    () =>
      abgelehnteAdresse.value === route.path ||
      route.matched.some(({ meta: { rollen } }) => {
        const role = loggedInAccount.value?.role
        return Array.isArray(rollen) && !!role && !rollen.includes(role)
      })
  )
}
