import type { Route } from '@/router'

const routesActivity: Route[] = [
  {
    name: 'Verwaltung Aktivitäten',
    path: 'activity',
    redirect: { name: 'Verwaltung Alle Aktivitäten' },
    children: [
      {
        name: 'Verwaltung Alle Aktivitäten',
        path: 'list',
        component: () => import('./ActivityList.vue'),
        meta: { recht: 'aktivitaet.ansehen' },
      },
    ],
  },
]

export default routesActivity
