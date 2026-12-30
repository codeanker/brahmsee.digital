import type { Route } from '@/router'

const routesAnfragen: Route[] = [
  { name: 'Gliederungsanfrage', path: '/anfrage/gliederung', component: () => import('./RequestGliederungAccess.vue') },
]

export default routesAnfragen
