import type { Route } from '@/router'
import { istSystemAdmin } from '@/composables/useRechte'

const routesBerechtigungen: Route[] = [
  // Diese Adresse steht in älteren Lesezeichen und passt für System Admins und Gliederungen
  {
    name: 'Zugriffsanfragen',
    path: '/access/requests',
    component: () => import('./Berechtigungen.vue'),
    beforeEnter: () => ({ name: istSystemAdmin() ? 'Berechtigungen Anfragen' : 'Gliederung Berechtigungen' }),
  },
  { path: '/access', redirect: { name: 'Zugriffsanfragen' } },
  {
    name: 'Gliederung Berechtigungen',
    path: '/gliederung/berechtigungen',
    component: () => import('./GliederungBerechtigungen.vue'),
    meta: { recht: 'einstellungen.bearbeiten' },
  },
  {
    name: 'Verwaltung Berechtigungen',
    path: 'berechtigungen',
    component: () => import('./Berechtigungen.vue'),
    redirect: { name: 'Berechtigungen Personen' },
    meta: { recht: 'systemAdmin' },
    children: [
      {
        name: 'Berechtigungen Personen',
        path: 'personen',
        component: () => import('./BerechtigungenPersonen.vue'),
      },
      {
        name: 'Berechtigungen Rollen',
        path: 'rollen',
        component: () => import('./RollenListe.vue'),
      },
      {
        name: 'Berechtigungen Vergleich',
        path: 'vergleich',
        component: () => import('./RollenVergleich.vue'),
      },
      {
        name: 'Berechtigungen Anfragen',
        path: 'anfragen',
        component: () => import('./Zugriffsanfragen.vue'),
      },
    ],
  },
  {
    name: 'Berechtigungen Rolle',
    path: 'berechtigungen/rollen/:rolleId',
    component: () => import('./RolleDetail.vue'),
    meta: { detailseite: true,
      recht: 'systemAdmin',
      breadcrumbs: [
        { text: 'Berechtigungen', to: { name: 'Berechtigungen Personen' } },
        { text: 'Rollen', to: { name: 'Berechtigungen Rollen' } },
      ],
    },
  },
]

export default routesBerechtigungen
