import './assets/main.scss'

import { createApp } from 'vue'
import { VueQueryPlugin } from '@tanstack/vue-query'
import { TRPCClientError } from '@trpc/client'
import type { AppRouter } from '@codeanker/api'
import App from './App.vue'
import router from './router'
import PrimeVue from 'primevue/config'

// Lehnt der Server eine Anfrage ab, ändert eine Wiederholung nichts. Nur andere Fehler werden wiederholt.
function retry(failureCount: number, error: Error) {
  const status = error instanceof TRPCClientError ? (error as TRPCClientError<AppRouter>).data?.httpStatus : undefined
  const abgelehnt = status !== undefined && status >= 400 && status < 500
  return !abgelehnt && failureCount < 3
}

createApp(App)
  .use(router)
  .use(PrimeVue)
  .use(VueQueryPlugin, { queryClientConfig: { defaultOptions: { queries: { retry } } } })
  .mount('#app')

// Set Document Title relate to the Hostname
document.title = window.location.hostname
