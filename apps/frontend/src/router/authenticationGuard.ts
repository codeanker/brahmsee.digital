import { type NavigationGuardWithThis } from 'vue-router'

import { loggedInAccount, reAuthenticate, wartetAufZugriff } from '@/composables/useAuthentication'

/** Auf diesen Seiten arbeitet nur die Verwaltung, sie hat einen eigenen Login */
const verwaltung = /^\/(verwaltung|dashboard|ausschreibungen?|development)(\/|$)/

export default function makeGuard(): NavigationGuardWithThis<undefined> {
  return async (to) => {
    if (!loggedInAccount.value) await reAuthenticate()

    if (!loggedInAccount.value) {
      if (to.meta.public) return true
      return {
        name: verwaltung.test(to.path) ? 'LoginVerwaltung' : 'Login',
        query: { redirect: to.path, ...to.query },
      }
    }
    if (to.name === 'Login' || to.name === 'LoginVerwaltung') return { name: 'Dashboard' }
    if (wartetAufZugriff.value && !to.meta.public && to.name !== 'Gliederungsanfrage') {
      return { name: 'Gliederungsanfrage' }
    }
    return true
  }
}
