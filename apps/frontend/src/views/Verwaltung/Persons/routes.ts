import type { Route } from '@/router'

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
        meta: { recht: 'personen.ansehen' },
      },
      {
        name: 'Verwaltung Person erstellen',
        path: 'create',
        component: () => import('./PersonCreate.vue'),
        meta: {
          recht: 'personen.bearbeiten',
          breadcrumbs: [{ text: 'Personen', to: { name: 'Verwaltung Alle Personen' } }] },
      },
      {
        name: 'Verwaltung Persondetails',
        path: ':personId/detail',
        component: () => import('./PersonDetail.vue'),
        meta: { detailseite: true, breadcrumbs: [{ text: 'Personen', to: { name: 'Verwaltung Alle Personen' } }] },
      },
    ],
  },
]

export default routesPerson
