import type { Route } from '@/router'

const routesAccount: Route[] = [
  {
    name: 'Verwaltung Accounts',
    path: 'accounts',
    redirect: { name: 'Verwaltung Alle Accounts' },
    children: [
      {
        name: 'Verwaltung Alle Accounts',
        path: 'list',
        component: () => import('./AccountList.vue'),
      },
      {
        name: 'Verwaltung Account erstellen',
        path: 'create',
        component: () => import('./AccountCreate.vue'),
        meta: { breadcrumbs: [{ text: 'Accounts', to: { name: 'Verwaltung Alle Accounts' } }] },
      },
      {
        name: 'Verwaltung Accountdetails',
        path: ':accountId/detail',
        component: () => import('./AccountDetail.vue'),
        meta: { breadcrumbs: [{ text: 'Accounts', to: { name: 'Verwaltung Alle Accounts' } }] },
      },
    ],
  },
]

export default routesAccount
