import type { AppRouter } from '@codeanker/api'
import { TRPCClientError } from '@trpc/client'
import { computed, ref } from 'vue'
import { useRoute, type RouteMeta, type RouteParamsGeneric } from 'vue-router'

import { loggedInAccount } from '@/composables/useAuthentication'
import { darf, darfIrgendwo, istSystemAdmin, type RechtOderIrgendeins } from '@/composables/useRechte'

const abgelehnteAdresse = ref<string>()

export function httpStatus(error: unknown) {
  return error instanceof TRPCClientError ? (error as TRPCClientError<AppRouter>).data?.httpStatus : undefined
}

/** Für Abfragen mit `meta: { seite: true }`: ohne ihr Ergebnis hat die Seite nichts zu zeigen */
export function meldeSeitenfehler(error: unknown) {
  const status = httpStatus(error)
  if (status !== undefined && status >= 400 && status < 500) abgelehnteAdresse.value = window.location.pathname
}

/** Fehlt für die Seite das Recht? Was in einer Veranstaltung liegt, braucht das Recht in genau dieser. */
function ohneRecht(meta: RouteMeta, inVeranstaltung: boolean, params: RouteParamsGeneric) {
  const recht = meta.recht as RechtOderIrgendeins | 'systemAdmin' | undefined
  if (recht === undefined) return false
  if (recht === 'systemAdmin') return !istSystemAdmin()
  const { veranstaltungId } = params
  return inVeranstaltung && typeof veranstaltungId === 'string' ? !darf(recht, { veranstaltungId }) : !darfIrgendwo(recht)
}

export function useSeitenfehler() {
  const route = useRoute()
  return computed(
    () =>
      abgelehnteAdresse.value === route.path ||
      (loggedInAccount.value !== undefined && route.matched.some(({ meta }) => ohneRecht(meta, !!route.meta.inVeranstaltung, route.params)))
  )
}
