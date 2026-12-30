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
        meta: { recht: 'systemAdmin' },
      },
      {
        name: 'Verwaltung Account erstellen',
        path: 'create',
        component: () => import('./AccountCreate.vue'),
        meta: { recht: 'systemAdmin', breadcrumbs: [{ text: 'Accounts', to: { name: 'Verwaltung Alle Accounts' } }] },
      },
      {
        name: 'Verwaltung Accountdetails',
        path: ':accountId/detail',
        component: () => import('./AccountDetail.vue'),
        meta: { detailseite: true, recht: 'systemAdmin', breadcrumbs: [{ text: 'Accounts', to: { name: 'Verwaltung Alle Accounts' } }] },
      },
    ],
  },
]

export default routesAccount
