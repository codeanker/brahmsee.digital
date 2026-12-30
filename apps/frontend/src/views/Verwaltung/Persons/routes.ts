import { loggedInAccount } from '@/composables/useAuthentication'
import type { Route } from '@/router'
import type { BreadcrumbDefinition } from '@/types'

/** Teilnehmende kommen von „Meine Personen“, die Verwaltung von der Liste */
const personenCrumb: BreadcrumbDefinition = () => ({
  text: 'Personen',
  to: { name: loggedInAccount.value?.role === 'USER' ? 'Meine Personen' : 'Verwaltung Alle Personen' },
})

const routesPerson: Route[] = [
  {
    name: 'Verwaltung Personen',
    path: 'persons',
    redirect: { name: 'Verwaltung Alle Personen' },
    children: [
      {
        name: 'Verwaltung Alle Personen',
        path: 'list',
        component: () => import('./PersonList.vue'),
      },
      {
        name: 'Verwaltung Person erstellen',
        path: 'create',
        component: () => import('./PersonCreate.vue'),
        meta: { breadcrumbs: [{ text: 'Personen', to: { name: 'Verwaltung Alle Personen' } }] },
      },
      {
        name: 'Verwaltung Persondetails',
        path: ':personId/detail',
        component: () => import('./PersonDetail.vue'),
        meta: { breadcrumbs: [personenCrumb] },
      },
    ],
  },
]

export default routesPerson
