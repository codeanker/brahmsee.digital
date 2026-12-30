import type { Route } from '@/router'
import type { BreadcrumbDefinition } from '@/types'

const detailCrumb: BreadcrumbDefinition = ({ params }) => ({
  text: 'Details zur Ausschreibung',
  to: {
    name: 'UnterveranstaltungDetail',
    params,
  },
})

export const routesUnterveranstaltung: Route[] = [
  {
    name: 'Auschreibungen',
    path: 'unterveranstaltung',
    redirect: { name: 'UnterveranstaltungList' },
    meta: {
      breadcrumbs: [
        {
          text: 'Ausschreibungen',
        },
      ],
    },
    children: [
      {
        name: 'UnterveranstaltungList',
        path: 'list',
        component: () => import('./UnterveranstaltungList.vue'),
        meta: {
          breadcrumbs: [
            {
              text: 'Liste',
            },
          ],
        },
      },
      {
        name: 'UnterveranstaltungCreate',
        path: 'create/:veranstaltungId?',
        component: () => import('./UnterveranstaltungCreate.vue'),
        meta: {
          breadcrumbs: [
            {
              text: 'Neue Ausschreibung',
            },
          ],
        },
      },
      {
        name: 'UnterveranstaltungEdit',
        path: ':unterveranstaltungId/edit',
        component: () => import('./UnterveranstaltungEdit.vue'),
        meta: {
          breadcrumbs: [
            detailCrumb,
            {
              text: 'Ausschreibung bearbeiten',
            },
          ],
        },
      },
      {
        name: 'Ausschreibung verwalten',
        path: ':unterveranstaltungId',
        component: () => import('./Ausschreibung.vue'),
        redirect: { name: 'UnterveranstaltungDetail' },
        meta: {
          breadcrumbs: [detailCrumb],
        },
        children: [
          {
            name: 'UnterveranstaltungDetail',
            path: 'uebersicht',
            component: () => import('./AusschreibungUebersicht.vue'),
          },
          {
            name: 'Ausschreibung Anmeldungen',
            path: 'anmeldungen',
            component: () => import('./AusschreibungAnmeldungen.vue'),
          },
          {
            name: 'Ausschreibung Marketingseite',
            path: 'marketing',
            component: () => import('./AusschreibungMarketing.vue'),
          },
          {
            name: 'Ausschreibung Dokumente',
            path: 'dokumente',
            component: () => import('./AusschreibungDokumente.vue'),
          },
          {
            name: 'Ausschreibung Felder',
            path: 'felder',
            component: () => import('./AusschreibungFelder.vue'),
          },
          {
            name: 'Ausschreibung Anmeldelinks',
            path: 'anmeldelinks',
            component: () => import('./AusschreibungAnmeldelinks.vue'),
          },
        ],
      },
      {
        name: 'Ausschreibung Anmeldung',
        path: ':unterveranstaltungId/anmeldungen/:anmeldungId',
        component: () => import('@/views/Anmeldungen/AnmeldungDetail.vue'),
        meta: {
          breadcrumbs: [
            detailCrumb,
            ({ params }) => ({
              text: 'Anmeldungen',
              to: {
                name: 'Ausschreibung Anmeldungen',
                params: { unterveranstaltungId: params.unterveranstaltungId },
              },
            }),
          ],
        },
      },
      {
        name: 'Unterveranstaltung Custom Field erstellen',
        path: ':unterveranstaltungId/fields/create',
        component: () => import('./CustomFields/CustomFieldUnterveranstaltungCreate.vue'),
        meta: {
          breadcrumbs: [
            detailCrumb,
            {
              text: 'Benutzerdefiniertes Feld erstellen',
            },
          ],
        },
      },
      {
        name: 'Unterveranstaltung Custom Fields sortieren',
        path: ':unterveranstaltungId/fields/order',
        component: () => import('./CustomFields/CustomFieldUnterveranstaltungOrder.vue'),
        meta: {
          breadcrumbs: [
            detailCrumb,
            {
              text: 'Benutzerdefinierte Felder sortieren',
            },
          ],
        },
      },
      {
        name: 'Unterveranstaltung Custom Field bearbeiten',
        path: ':unterveranstaltungId/fields/:fieldId',
        component: () => import('./CustomFields/CustomFieldUnterveranstaltungEdit.vue'),
        meta: {
          breadcrumbs: [
            detailCrumb,
            {
              text: 'Benutzerdefiniertes Feld bearbeiten',
            },
          ],
        },
      },
    ],
  },
]
