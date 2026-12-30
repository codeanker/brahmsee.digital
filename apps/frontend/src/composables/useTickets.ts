import type { AnmeldungStatus, RouterOutput } from '@codeanker/api'
import { CheckCircleIcon, ClockIcon, XCircleIcon } from '@heroicons/vue/24/outline'
import { useQuery, useQueryClient } from '@tanstack/vue-query'
import { computed, type FunctionalComponent } from 'vue'

import { apiClient } from '@/api'
import { leseOfflineKopie, offlineStand, speichereOfflineKopie } from '@/composables/offlineKopie'
import { loggedInAccount } from '@/composables/useAuthentication'
import { istNetzfehler } from '@/helpers/netzfehler'

export type Ticket = RouterOutput['anmeldung']['tickets']['tickets'][number]

/** So heißt der Stand der Anmeldung für die Familie */
export const ticketStatus: Record<AnmeldungStatus, { text: string; icon: FunctionalComponent }> = {
  BESTAETIGT: { text: 'Bestätigt', icon: CheckCircleIcon },
  OFFEN: { text: 'Wird noch geprüft', icon: ClockIcon },
  STORNIERT: { text: 'Abgemeldet', icon: XCircleIcon },
  ABGELEHNT: { text: 'Abgelehnt', icon: XCircleIcon },
}

export const istAktiv = ({ status, vergangen }: Ticket) => !vergangen && (status === 'OFFEN' || status === 'BESTAETIGT')

async function ticketsLaden() {
  try {
    const ergebnis = await apiClient.anmeldung.tickets.query()
    offlineStand.value = undefined
    if (loggedInAccount.value) speichereOfflineKopie(loggedInAccount.value, ergebnis)
    return ergebnis
  } catch (error) {
    const kopie = istNetzfehler(error) ? leseOfflineKopie() : undefined
    if (!kopie || kopie.account.id !== loggedInAccount.value?.id) throw error
    offlineStand.value = kopie.stand
    return kopie.tickets
  }
}

/** Anmeldungen der Familie, die nächste Veranstaltung zuerst */
export function useTickets() {
  const queryClient = useQueryClient()
  const { data, isPending } = useQuery({
    queryKey: ['anmeldung', 'tickets'],
    queryFn: ticketsLaden,
    // Auch ohne Netz ausführen, dann kommt die Kopie vom Gerät
    networkMode: 'always',
  })

  const tickets = computed(() => data.value?.tickets ?? [])
  const weitere = computed(() => data.value?.weitere ?? [])
  /** Laufende und kommende Veranstaltungen mit ihren gültigen Anmeldungen */
  const veranstaltungen = computed(() => {
    const gruppen = new Map<string, Ticket[]>()
    for (const ticket of tickets.value.filter(istAktiv)) {
      const { id } = ticket.veranstaltung
      gruppen.set(id, [...(gruppen.get(id) ?? []), ticket])
    }
    return [...gruppen.values()].map((gruppe) => ({ veranstaltung: gruppe[0].veranstaltung, tickets: gruppe }))
  })

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['anmeldung'] })
  return { tickets, weitere, veranstaltungen, isPending, refresh }
}
