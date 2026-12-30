import type { Route } from '@/router'

const routesMeineDaten: Route[] = [
  {
    name: 'Meine Daten',
    path: '/my',
    meta: {
      breadcrumbs: [
        {
          text: 'Personen',
        },
      ],
    },
    children: [
      {
        name: 'Meine Personen',
        path: 'persons',
        component: () => import('./MeinePersonen.vue'),
      },
      {
        name: 'Meine Anmeldungen',
        path: 'anmeldungen',
        component: () => import('./MeineAnmeldungen.vue'),
      },
      {
        name: 'Meine Anmeldung',
        path: 'anmeldungen/:anmeldungId',
        component: () => import('@/views/Anmeldungen/AnmeldungDetail.vue'),
        meta: {
          breadcrumbs: [{ text: 'Anmeldungen', to: { name: 'Meine Anmeldungen' } }],
        },
      },

      {
        name: 'Anmeldung zuordnen',
        path: 'anmeldung-zuordnen',
        component: () => import('./AnmeldungZuordnen.vue'),
      },
    ],
  },
]

export default routesMeineDaten
