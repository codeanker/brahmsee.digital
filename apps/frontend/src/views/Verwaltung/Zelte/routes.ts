import type { Route } from '@/router'

const zelteRoutes: Route[] = [
  {
    name: 'Verwaltung Zelte',
    path: 'zelte',
    component: () => import('./Zelte.vue'),
    redirect: { name: 'Zelte Bestand' },
    meta: { recht: 'stammdaten.ansehen' },
    children: [
      {
        // Die Blende mit einem Zelt liegt über der Liste, `neu` legt eins an
        name: 'Zelte Bestand',
        path: 'bestand/:zeltId?',
        component: () => import('./ZelteBestand.vue'),
        meta: { recht: 'stammdaten.ansehen' },
      },
      {
        name: 'Zelte Einsätze',
        path: 'einsaetze',
        component: () => import('./ZelteEinsaetze.vue'),
        meta: { recht: 'stammdaten.ansehen' },
      },
    ],
  },
]

export default zelteRoutes
