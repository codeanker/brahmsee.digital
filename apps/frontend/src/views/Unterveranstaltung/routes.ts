import { aktiveVeranstaltungId, aktiveVeranstaltungName } from '@/composables/useAktiveVeranstaltung'
import { loggedInAccount } from '@/composables/useAuthentication'
import type { Route } from '@/router'
import { aktiveAusschreibungName } from '@/composables/useAusschreibung'
import type { BreadcrumbDefinition } from '@/types'
import type { RouteParamsGeneric } from 'vue-router'

const inVeranstaltung = (params: RouteParamsGeneric) =>
  loggedInAccount.value?.role === 'ADMIN' && !!(params.unterveranstaltungId || params.veranstaltungId)

/** Admins kommen aus der Veranstaltung hierher, Gliederungen aus ihrer eigenen Liste */
const wegZurListe: BreadcrumbDefinition[] = [
  ({ params }) => (inVeranstaltung(params) ? { text: 'Veranstaltungen', to: { name: 'Dashboard' } } : undefined),
  ({ params }) =>
    inVeranstaltung(params) && aktiveVeranstaltungId.value
      ? {
          text: aktiveVeranstaltungName.value ?? 'Veranstaltung',
          to: { name: 'Verwaltung Veranstaltungsdetails', params: { veranstaltungId: aktiveVeranstaltungId.value } },
        }
      : undefined,
  ({ params }) => ({
    text: 'Ausschreibungen',
    to:
      inVeranstaltung(params) && aktiveVeranstaltungId.value
        ? {
            name: 'Verwaltung Veranstaltung Ausschreibungen',
            params: { veranstaltungId: aktiveVeranstaltungId.value },
          }
        : { name: 'UnterveranstaltungList' },
  }),
]

const detailCrumb: BreadcrumbDefinition = ({ params }) => ({
  text: aktiveAusschreibungName.value ?? 'Ausschreibung',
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
      rollen: ['ADMIN', 'GLIEDERUNG_ADMIN'],
      breadcrumbs: wegZurListe,
    },
    children: [
      {
        name: 'UnterveranstaltungList',
        path: 'list',
        component: () => import('./UnterveranstaltungList.vue'),
      },
      {
        name: 'UnterveranstaltungCreate',
        path: 'create/:veranstaltungId?',
        component: () => import('./UnterveranstaltungCreate.vue'),
      },
      {
        name: 'UnterveranstaltungEdit',
        path: ':unterveranstaltungId/edit',
        component: () => import('./UnterveranstaltungEdit.vue'),
        meta: {
          breadcrumbs: [detailCrumb],
        },
      },
      {
        name: 'Ausschreibung verwalten',
        path: ':unterveranstaltungId',
        component: () => import('./Ausschreibung.vue'),
        redirect: { name: 'UnterveranstaltungDetail' },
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
        name: 'Marketingseite bearbeiten',
        path: ':unterveranstaltungId/marketing/:abschnitt(kopfbereich|beschreibung|gruende|fragen|kontakt)',
        component: () => import('./MarketingBearbeiten.vue'),
        meta: {
          breadcrumbs: [detailCrumb],
        },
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
    ],
  },
]
