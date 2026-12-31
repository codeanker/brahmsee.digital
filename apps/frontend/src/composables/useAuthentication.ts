import { computed, ref } from 'vue'

import { apiClient } from '../api'

import { leseOfflineKopie, offlineStand } from '@/composables/offlineKopie'
import { istNetzfehler } from '@/helpers/netzfehler'
import { clearJwt, getGeraet, getJwt, saveJwt } from '@/helpers/session'
import { queryClient } from '@/queryClient'
import router from '@/router'
import type { RouterInput, RouterOutput } from '@codeanker/api'

type LoggedInAccount = RouterOutput['person']['authenticatedGet']

export const loggedInAccount = ref<LoggedInAccount>()

/** Login der Verwaltung ohne Rolle: wartet auf den Zugriff auf eine Gliederung und sieht nur die eigene Anfrage */
export const wartetAufZugriff = computed(() => loggedInAccount.value?.wartetAufZugriff ?? false)

/** Die Gliederung, die der Account verwaltet */
export const eigeneGliederung = computed(() => loggedInAccount.value?.gliederungen[0])

/** Öffnet die Anwendung, wenn der Login vollständig ist */
export function uebernehmeLogin({ accessToken, account }: { accessToken: string; account: LoggedInAccount }) {
  saveJwt(accessToken)
  loggedInAccount.value = account
}

/** Prüft das Passwort. Auf einem gemerkten Gerät ist der Login damit fertig, sonst folgt der zweite Faktor. */
export async function login(input: Pick<RouterInput['authentication']['login'], 'email' | 'password'>) {
  const antwort = await apiClient.authentication.login.mutate({ ...input, geraet: getGeraet() })
  if (antwort.schritt === 'fertig') uebernehmeLogin(antwort)
  return antwort
}

export async function loginMitCode(input: RouterInput['authentication']['codeEinloesen']) {
  const { accessToken, account } = await apiClient.authentication.codeEinloesen.mutate(input)
  saveJwt(accessToken, input.angemeldetBleiben)
  loggedInAccount.value = account
}

export async function reAuthenticate() {
  const storedJwt = getJwt()
  if (storedJwt === null) return false
  if (new Date(parseJwt(storedJwt).exp * 1000) < new Date()) {
    clearJwt()
    return false
  }
  try {
    loggedInAccount.value = await apiClient.person.authenticatedGet.query()
    return loggedInAccount.value
  } catch (error) {
    // Ohne Netz bleibt angemeldet, wer Tickets auf dem Gerät hat. Eine Ablehnung des Servers gilt immer.
    loggedInAccount.value = istNetzfehler(error) ? leseOfflineKopie()?.account : undefined
    return loggedInAccount.value ?? false
  }
}

export async function logout() {
  offlineStand.value = undefined
  const login = loggedInAccount.value?.zugang === 'VERWALTUNG' ? 'LoginVerwaltung' : 'Login'
  clearJwt()
  loggedInAccount.value = undefined
  await router.push({ name: login })
  // Wer sich danach an diesem Gerät anmeldet, darf keine Daten des vorigen Kontos sehen
  queryClient.clear()
}

function parseJwt(jwt: string) {
  const [, payload] = jwt.split('.')
  return JSON.parse(atob(payload)) as { exp: number }
}
