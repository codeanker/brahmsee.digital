import type { Route } from '@/router'

const routesConfirm: Route[] = [
  {
    name: 'ConfirmGliederungAccess',
    path: '/confirm/gliederung-access/:token',
    component: () => import('./GliederungAccess.vue'),
    meta: { public: true },
  },
]

export default routesConfirm
