import type { Route } from '@/router'

const orteRoutes: Route[] = [
  {
    name: 'Verwaltung Orte',
    path: 'orte',
    redirect: { name: 'Verwaltung Alle Orte' },
    children: [
      {
        name: 'Verwaltung Alle Orte',
        path: 'liste',
        component: () => import('./OrtList.vue'),
        meta: { recht: 'stammdaten.ansehen' },
      },
      {
        name: 'Verwaltung Ort erstellen',
        path: 'erstellen',
        component: () => import('./OrtList.vue'),
        meta: { recht: 'stammdaten.bearbeiten' },
      },
      {
        name: 'Verwaltung Ortdetails',
        path: ':ortId',
        component: () => import('./OrtList.vue'),
        meta: { recht: 'stammdaten.ansehen' },
      },
    ],
  },
]

export default orteRoutes
