import { aktiveVeranstaltungId, aktiveVeranstaltungName } from '@/composables/useAktiveVeranstaltung'
import { verwaltetVeranstaltung } from '@/composables/useRechte'
import type { Route } from '@/router'
import { aktiveAusschreibungName } from '@/composables/useAusschreibung'
import type { BreadcrumbDefinition } from '@/types'
import type { RouteParamsGeneric } from 'vue-router'

const verwaltend = () => verwaltetVeranstaltung(aktiveVeranstaltungId.value)
const uebersicht = ({ unterveranstaltungId }: RouteParamsGeneric) => ({
  name: 'UnterveranstaltungDetail',
  params: { unterveranstaltungId },
})

/** Mit einer Rolle in der Veranstaltung liegt die Ausschreibung in ihr, für Gliederungen ist sie die Veranstaltung */
const wegZurVeranstaltung: BreadcrumbDefinition[] = [
  { text: 'Veranstaltungen', to: { name: 'Dashboard' } },
  ({ params }) => {
    const text = aktiveVeranstaltungName.value ?? 'Veranstaltung'
    if (!verwaltend()) return params.unterveranstaltungId ? { text, to: uebersicht(params) } : undefined
    const veranstaltungId = aktiveVeranstaltungId.value
    return veranstaltungId ? { text, to: { name: 'Verwaltung Veranstaltungsdetails', params: { veranstaltungId } } } : undefined
  },
  () => {
    const veranstaltungId = aktiveVeranstaltungId.value
    return verwaltend() && veranstaltungId
      ? { text: 'Ausschreibungen', to: { name: 'Verwaltung Veranstaltung Ausschreibungen', params: { veranstaltungId } } }
      : undefined
  },
]

const detailCrumb: BreadcrumbDefinition = ({ params }) =>
  verwaltend() ? { text: aktiveAusschreibungName.value ?? 'Ausschreibung', to: uebersicht(params) } : undefined

const mailCrumb: BreadcrumbDefinition = ({ params }) => ({
  text: 'E-Mails',
  to: { name: 'Ausschreibung E-Mails', params: { unterveranstaltungId: params.unterveranstaltungId } },
})

export const routesUnterveranstaltung: Route[] = [
  {
    name: 'Auschreibungen',
    path: 'unterveranstaltung',
    redirect: { name: 'Dashboard' },
    meta: {
      recht: '*',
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
        meta: { recht: 'ausschreibungen.bearbeiten' },
      },
      { path: ':unterveranstaltungId/edit', redirect: { name: 'UnterveranstaltungEdit' } },
      {
        name: 'UnterveranstaltungEdit',
        path: ':unterveranstaltungId/einstellungen',
        component: () => import('./AusschreibungEinstellungen.vue'),
        meta: {
          detailseite: true,
          recht: 'ausschreibungen.bearbeiten',
          breadcrumbs: [detailCrumb],
        },
      },
      // Mit einer Rolle in der Veranstaltung liegen diese Bereiche dort
      {
        name: 'Ausschreibung Programm',
        path: ':unterveranstaltungId/programm',
        component: () => import('@/views/Verwaltung/Veranstaltungen/VeranstaltungProgramm.vue'),
        meta: { recht: 'programm.ansehen' },
      },
      {
        name: 'Ausschreibung Verpflegung',
        path: ':unterveranstaltungId/verpflegung',
        component: () => import('@/views/Verwaltung/Verpflegung/GliederungVerpflegung.vue'),
        meta: { recht: 'verpflegung.ansehen' },
      },
      {
        name: 'Ausschreibung Anwesenheit',
        path: ':unterveranstaltungId/anwesenheit',
        component: () => import('@/views/Verwaltung/Anwesenheit/VeranstaltungAnwesenheit.vue'),
        meta: { recht: 'anwesenheit.ansehen' },
      },
      {
        name: 'Ausschreibung E-Mails',
        path: ':unterveranstaltungId/e-mails',
        component: () => import('@/views/Verwaltung/Emails/GliederungEmails.vue'),
        meta: { recht: 'emails.ansehen', breadcrumbs: [detailCrumb] },
      },
      {
        name: 'Ausschreibung E-Mail schreiben',
        path: ':unterveranstaltungId/e-mails/schreiben/:rundmailId?',
        component: () => import('@/views/Verwaltung/Emails/Schreiben.vue'),
        meta: { recht: 'emails.bearbeiten', detailseite: true, breadcrumbs: [detailCrumb, mailCrumb] },
      },
      {
        name: 'Ausschreibung E-Mail prüfen',
        path: ':unterveranstaltungId/e-mails/:rundmailId/pruefen',
        component: () => import('@/views/Verwaltung/Emails/Pruefen.vue'),
        meta: { recht: 'emails.bearbeiten', detailseite: true, breadcrumbs: [detailCrumb, mailCrumb] },
      },
      {
        name: 'Ausschreibung E-Mail Bericht',
        path: ':unterveranstaltungId/e-mails/:rundmailId',
        component: () => import('@/views/Verwaltung/Emails/Bericht.vue'),
        meta: { recht: 'emails.ansehen', detailseite: true, breadcrumbs: [detailCrumb, mailCrumb] },
      },
      {
        name: 'Ausschreibung Exporte',
        path: ':unterveranstaltungId/exporte',
        component: () => import('@/views/Verwaltung/Veranstaltungen/VeranstaltungExporte.vue'),
        meta: { recht: 'exporte.ansehen' },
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
            meta: { recht: 'anmeldungen.ansehen' },
          },
          {
            name: 'Ausschreibung Marketingseite',
            path: 'marketing',
            component: () => import('./AusschreibungMarketing.vue'),
            meta: { recht: 'ausschreibungen.ansehen' },
          },
          {
            name: 'Ausschreibung Dokumente',
            path: 'dokumente',
            component: () => import('./AusschreibungDokumente.vue'),
            meta: { recht: 'ausschreibungen.ansehen' },
          },
          {
            name: 'Ausschreibung Felder',
            path: 'felder',
            component: () => import('./AusschreibungFelder.vue'),
            meta: { recht: 'einstellungen.ansehen' },
          },
          {
            name: 'Ausschreibung Anmeldelinks',
            path: 'anmeldelinks',
            component: () => import('./AusschreibungAnmeldelinks.vue'),
            meta: { recht: 'einstellungen.ansehen' },
          },
        ],
      },
      {
        name: 'Marketingseite bearbeiten',
        path: ':unterveranstaltungId/marketing/:abschnitt(gestaltung|kopfbereich|beschreibung|gruende|fragen|kontakt)',
        component: () => import('./MarketingBearbeiten.vue'),
        meta: {
          recht: 'ausschreibungen.bearbeiten',
          breadcrumbs: [detailCrumb],
        },
      },
      {
        name: 'Ausschreibung Anmeldung',
        path: ':unterveranstaltungId/anmeldungen/:anmeldungId',
        component: () => import('@/views/Anmeldungen/AnmeldungDetail.vue'),
        meta: { detailseite: true,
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
