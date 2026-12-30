import { aktiveVeranstaltungId, aktiveVeranstaltungName } from '@/composables/useAktiveVeranstaltung'
import { loggedInAccount } from '@/composables/useAuthentication'
import type { Route } from '@/router'
import { aktiveAusschreibungName } from '@/composables/useAusschreibung'
import type { BreadcrumbDefinition } from '@/types'
import type { RouteParamsGeneric } from 'vue-router'

const isAdmin = () => loggedInAccount.value?.role === 'ADMIN'
const uebersicht = ({ unterveranstaltungId }: RouteParamsGeneric) => ({
  name: 'UnterveranstaltungDetail',
  params: { unterveranstaltungId },
})

/** Für Admins liegt die Ausschreibung in der Veranstaltung, für Gliederungen ist sie die Veranstaltung */
const wegZurVeranstaltung: BreadcrumbDefinition[] = [
  { text: 'Veranstaltungen', to: { name: 'Dashboard' } },
  ({ params }) => {
    const text = aktiveVeranstaltungName.value ?? 'Veranstaltung'
    if (!isAdmin()) return params.unterveranstaltungId ? { text, to: uebersicht(params) } : undefined
    const veranstaltungId = aktiveVeranstaltungId.value
    return veranstaltungId ? { text, to: { name: 'Verwaltung Veranstaltungsdetails', params: { veranstaltungId } } } : undefined
  },
  () => {
    const veranstaltungId = aktiveVeranstaltungId.value
    return isAdmin() && veranstaltungId
      ? { text: 'Ausschreibungen', to: { name: 'Verwaltung Veranstaltung Ausschreibungen', params: { veranstaltungId } } }
      : undefined
  },
]

const detailCrumb: BreadcrumbDefinition = ({ params }) =>
  isAdmin() ? { text: aktiveAusschreibungName.value ?? 'Ausschreibung', to: uebersicht(params) } : undefined

export const routesUnterveranstaltung: Route[] = [
  {
    name: 'Auschreibungen',
    path: 'unterveranstaltung',
    redirect: { name: 'Dashboard' },
    meta: {
      rollen: ['ADMIN', 'GLIEDERUNG_ADMIN'],
      breadcrumbs: wegZurVeranstaltung,
    },
    children: [
      // Früher gab es hier eine eigene Tabelle
      { path: 'list', redirect: { name: 'Dashboard' } },
      { path: 'create', redirect: { name: 'Dashboard' } },
      {
        name: 'UnterveranstaltungCreate',
        path: 'create/:veranstaltungId',
        component: () => import('./UnterveranstaltungCreate.vue'),
      },
      { path: ':unterveranstaltungId/edit', redirect: { name: 'UnterveranstaltungEdit' } },
      {
        name: 'UnterveranstaltungEdit',
        path: ':unterveranstaltungId/einstellungen',
        component: () => import('./AusschreibungEinstellungen.vue'),
        meta: {
          breadcrumbs: [detailCrumb],
        },
      },
      // Admins finden diese Bereiche an der Veranstaltung
      {
        name: 'Ausschreibung Programm',
        path: ':unterveranstaltungId/programm',
        component: () => import('@/views/Verwaltung/Veranstaltungen/VeranstaltungProgramm.vue'),
      },
      {
        name: 'Ausschreibung Anwesenheit',
        path: ':unterveranstaltungId/anwesenheit',
        component: () => import('@/views/Verwaltung/Anwesenheit/VeranstaltungAnwesenheit.vue'),
      },
      {
        name: 'Ausschreibung Exporte',
        path: ':unterveranstaltungId/exporte',
        component: () => import('@/views/Verwaltung/Veranstaltungen/VeranstaltungExporte.vue'),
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
