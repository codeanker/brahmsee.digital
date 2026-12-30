import { aktiveVeranstaltungName } from '@/composables/useAktiveVeranstaltung'
import type { Route } from '@/router'
import type { BreadcrumbDefinition } from '@/types'

const detailCrumb: BreadcrumbDefinition = ({ params }) => ({
  text: aktiveVeranstaltungName.value ?? 'Veranstaltung',
  to: {
    name: 'Verwaltung Veranstaltungsdetails',
    params,
  },
})

// Früher war die Detailseite in Reiter aufgeteilt. Alte Links wie "?tab=3" führen so weiter ans Ziel.
const alteReiter: Record<string, string> = {
  '1': 'Verwaltung Veranstaltung Exporte',
  '2': 'Verwaltung Veranstaltung Bedingungen',
  '3': 'Verwaltung Veranstaltung Programm',
  '4': 'Verwaltung Veranstaltung Ausschreibungen',
  '5': 'Verwaltung Veranstaltung Anmeldelinks',
  '6': 'Verwaltung Veranstaltung Felder',
}

const veranstaltungRoutes: Route[] = [
  {
    name: 'Verwaltung Veranstaltungen',
    path: 'veranstaltung',
    redirect: { name: 'Verwaltung Alle Veranstaltungen' },
    meta: {
      breadcrumbs: [
        {
          text: 'Veranstaltungen',
          to: { name: 'Dashboard' },
        },
      ],
    },
    children: [
      {
        name: 'Verwaltung Alle Veranstaltungen',
        path: 'liste',
        component: () => import('./VeranstaltungList.vue'),
        meta: {
          breadcrumbs: [
            {
              text: 'Übersicht',
            },
          ],
        },
      },
      {
        name: 'Verwaltung Veranstaltung erstellen',
        path: 'erstellen',
        component: () => import('./VeranstaltungCreate.vue'),
      },
      {
        name: 'Verwaltung Veranstaltungsdetails',
        path: ':veranstaltungId',
        component: () => import('./VeranstaltungDetail.vue'),
        beforeEnter: ({ query, params }) => {
          const name = alteReiter[String(query.tab)]
          return name ? { name, params } : true
        },
        meta: {
          breadcrumbs: [detailCrumb],
        },
      },
      {
        name: 'Verwaltung Veranstaltung Anmeldungen',
        path: ':veranstaltungId/anmeldungen',
        component: () => import('./VeranstaltungAnmeldungen.vue'),
        meta: {
          breadcrumbs: [detailCrumb],
        },
      },
      {
        name: 'Verwaltung Veranstaltung Anmeldung',
        path: ':veranstaltungId/anmeldungen/:anmeldungId',
        component: () => import('@/views/Anmeldungen/AnmeldungDetail.vue'),
        meta: {
          breadcrumbs: [
            detailCrumb,
            ({ params }) => ({
              text: 'Anmeldungen',
              to: { name: 'Verwaltung Veranstaltung Anmeldungen', params: { veranstaltungId: params.veranstaltungId } },
            }),
          ],
        },
      },
      {
        name: 'Verwaltung Veranstaltung Ausschreibungen',
        path: ':veranstaltungId/ausschreibungen',
        component: () => import('./VeranstaltungAusschreibungen.vue'),
        meta: {
          breadcrumbs: [detailCrumb],
        },
      },
      {
        name: 'Verwaltung Veranstaltung Programm',
        path: ':veranstaltungId/programm',
        component: () => import('./VeranstaltungProgramm.vue'),
        meta: {
          breadcrumbs: [detailCrumb],
        },
      },
      {
        name: 'Verwaltung Veranstaltung Exporte',
        path: ':veranstaltungId/exporte',
        component: () => import('./VeranstaltungExporte.vue'),
        meta: {
          breadcrumbs: [detailCrumb],
        },
      },
      {
        path: ':veranstaltungId/edit',
        redirect: { name: 'VerwaltungVeranstaltungEdit' },
      },
      {
        name: 'Verwaltung Veranstaltung Einstellungen',
        path: ':veranstaltungId/einstellungen',
        component: () => import('./VeranstaltungEinstellungen.vue'),
        redirect: { name: 'VerwaltungVeranstaltungEdit' },
        meta: {
          breadcrumbs: [detailCrumb],
        },
        children: [
          {
            name: 'VerwaltungVeranstaltungEdit',
            path: 'allgemein',
            component: () => import('./VeranstaltungEdit.vue'),
          },
          {
            name: 'Verwaltung Veranstaltung Bedingungen',
            path: 'bedingungen',
            component: () => import('./VeranstaltungBedingungen.vue'),
          },
          {
            name: 'Verwaltung Veranstaltung Storno',
            path: 'storno',
            component: () => import('./VeranstaltungStorno.vue'),
          },
          {
            name: 'Verwaltung Veranstaltung Felder',
            path: 'felder',
            component: () => import('./VeranstaltungFelder.vue'),
          },
          {
            name: 'Verwaltung Veranstaltung Anmeldelinks',
            path: 'anmeldelinks',
            component: () => import('./VeranstaltungAnmeldelinks.vue'),
          },
        ],
      },
      {
        name: 'Verwaltung Custom Field erstellen',
        path: ':veranstaltungId/fields/create',
        component: () => import('./CustomFields/CustomFieldVeranstaltungCreate.vue'),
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
        name: 'Veranstaltung Custom Fields sortieren',
        path: ':veranstaltungId/fields/order',
        component: () => import('./CustomFields/CustomFieldVeranstaltungOrder.vue'),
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
        name: 'Verwaltung Custom Field bearbeiten',
        path: ':veranstaltungId/fields/:fieldId',
        component: () => import('./CustomFields/CustomFieldVeranstaltungEdit.vue'),
        meta: {
          breadcrumbs: [
            detailCrumb,
            {
              text: 'Benutzerdefiniertes Feld bearbeiten',
            },
          ],
        },
      },
      {
        name: 'Verwaltung Programmpunkt erstellen',
        path: ':veranstaltungId/program/create',
        component: () => import('../Program/ProgramForm.vue'),
        meta: {
          breadcrumbs: [
            detailCrumb,
            {
              text: 'Programmpunkt anlegen',
            },
          ],
        },
      },
      {
        name: 'Verwaltung Programmpunkt bearbeiten',
        path: ':veranstaltungId/program/:programId/edit',
        component: () => import('../Program/ProgramForm.vue'),
        meta: {
          breadcrumbs: [
            detailCrumb,
            {
              text: 'Programmpunkt bearbeiten',
            },
          ],
        },
      },
    ],
  },
]

export default veranstaltungRoutes
