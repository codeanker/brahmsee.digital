import { computed, ref } from 'vue'

import { apiClient } from '../api'

import { clearJwt, getJwt, saveJwt } from '@/helpers/session'
import { queryClient } from '@/queryClient'
import router from '@/router'
import type { RouterInput, RouterOutput } from '@codeanker/api'

type LoggedInAccount = RouterOutput['person']['authenticatedGet']

export const loggedInAccount = ref<LoggedInAccount>()

/** Login der Verwaltung ohne Rolle: wartet auf den Zugriff auf eine Gliederung und sieht nur die eigene Anfrage */
export const wartetAufZugriff = computed(
  () => loggedInAccount.value?.role === 'USER' && loggedInAccount.value.zugang === 'VERWALTUNG'
)

export async function login(input: RouterInput['authentication']['login']) {
  const { accessToken, account } = await apiClient.authentication.login.mutate(input)
  saveJwt(accessToken)
  loggedInAccount.value = account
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
  } catch {
    return false
  }
}

export async function logout() {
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
