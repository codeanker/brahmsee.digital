import type { Route } from '@/router'

const gliederungRoutes: Route[] = [
  {
    name: 'Verwaltung Gliederungen',
    path: 'gliederungen',
    redirect: { name: 'Verwaltung Alle Gliederungen' },
    children: [
      {
        name: 'Verwaltung Alle Gliederungen',
        path: 'liste',
        component: () => import('./GliederungList.vue'),
      },
      {
        name: 'Verwaltung Gliederung Erstellen',
        path: 'erstellen',
        component: () => import('./GliederungList.vue'),
      },
      {
        name: 'Verwaltung Gliederungsdetails',
        path: ':gliederungId',
        component: () => import('./GliederungDetail.vue'),
        meta: { breadcrumbs: [{ text: 'Gliederungen', to: { name: 'Verwaltung Alle Gliederungen' } }] },
      },
    ],
  },
]

export default gliederungRoutes
