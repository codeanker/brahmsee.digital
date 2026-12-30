import superjson from 'superjson'
import { ref } from 'vue'

import { getOfflineKopie, saveOfflineKopie } from '@/helpers/session'
import type { RouterOutput } from '@codeanker/api'

type Kopie = {
  account: RouterOutput['person']['authenticatedGet']
  tickets: RouterOutput['anmeldung']['tickets']
  stand: Date
}

/** Gesetzt, solange die Tickets vom Gerät kommen und nicht vom Server */
export const offlineStand = ref<Date>()

export function speichereOfflineKopie(account: Kopie['account'], { tickets }: Kopie['tickets']) {
  const kopie: Kopie = { account, tickets: { tickets, weitere: [] }, stand: new Date() }
  try {
    saveOfflineKopie(tickets.length > 0 ? superjson.stringify(kopie) : undefined)
  } catch {
    // Voller Speicher: die Tickets sind da, nur eben nicht ohne Netz
  }
}

export function leseOfflineKopie(): Kopie | undefined {
  const text = getOfflineKopie()
  if (text === null) return undefined
  try {
    return superjson.parse<Kopie>(text)
  } catch {
    return undefined
  }
}
