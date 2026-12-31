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

const mailCrumb: BreadcrumbDefinition = ({ params }) => ({ text: 'E-Mails', to: { name: 'E-Mails Gesendet', params: { veranstaltungId: params.veranstaltungId } } })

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
    redirect: { name: 'Dashboard' },
    meta: {
      recht: '*',
      inVeranstaltung: true,
      breadcrumbs: [
        {
          text: 'Veranstaltungen',
          to: { name: 'Dashboard' },
        },
      ],
    },
    children: [
      // Früher gab es hier eine eigene Tabelle
      { path: 'liste', redirect: { name: 'Dashboard' } },
      {
        name: 'Verwaltung Veranstaltung erstellen',
        path: 'erstellen',
        component: () => import('./VeranstaltungCreate.vue'),
        meta: { recht: 'systemAdmin' },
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
          recht: 'anmeldungen.ansehen',
          breadcrumbs: [detailCrumb],
        },
      },
      {
        name: 'Verwaltung Veranstaltung Anmeldung',
        path: ':veranstaltungId/anmeldungen/:anmeldungId',
        component: () => import('@/views/Anmeldungen/AnmeldungDetail.vue'),
        meta: { detailseite: true,
          recht: 'anmeldungen.ansehen',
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
        name: 'Verwaltung Veranstaltung Crew',
        path: ':veranstaltungId/crew',
        component: () => import('../Crew/VeranstaltungCrew.vue'),
        redirect: { name: 'Crew Übernachtung' },
        meta: {
          recht: 'crew.ansehen',
          breadcrumbs: [detailCrumb],
        },
        children: [
          {
            name: 'Crew Übernachtung',
            path: 'uebernachtung',
            component: () => import('../Crew/CrewUebernachtung.vue'),
          },
          {
            name: 'Crew Betten',
            path: 'betten',
            component: () => import('../Crew/CrewBetten.vue'),
          },
          {
            name: 'Crew Mahlzeiten',
            path: 'mahlzeiten',
            component: () => import('../Crew/CrewMahlzeiten.vue'),
          },
          {
            name: 'Crew Angaben',
            path: 'angaben',
            component: () => import('../Crew/CrewAngaben.vue'),
          },
        ],
      },
      {
        name: 'Verwaltung Veranstaltung Ausschreibungen',
        path: ':veranstaltungId/ausschreibungen',
        component: () => import('./VeranstaltungAusschreibungen.vue'),
        meta: {
          recht: 'ausschreibungen.ansehen',
          breadcrumbs: [detailCrumb],
        },
      },
      {
        name: 'Verwaltung Veranstaltung Programm',
        path: ':veranstaltungId/programm',
        component: () => import('./VeranstaltungProgramm.vue'),
        meta: {
          recht: 'programm.ansehen',
          breadcrumbs: [detailCrumb],
        },
      },
      {
        name: 'Verwaltung Veranstaltung Unterbringung',
        path: ':veranstaltungId/unterbringung',
        component: () => import('../Unterbringung/VeranstaltungUnterbringung.vue'),
        redirect: { name: 'Unterbringung Verteilen' },
        meta: {
          recht: 'unterbringung.ansehen',
          breadcrumbs: [detailCrumb],
        },
        children: [
          {
            name: 'Unterbringung Verteilen',
            path: 'verteilen',
            component: () => import('../Unterbringung/UnterbringungVerteilen.vue'),
          },
          {
            name: 'Unterbringung Plan',
            path: 'plan',
            component: () => import('../Unterbringung/UnterbringungPlan.vue'),
          },
          {
            name: 'Unterbringung Tabelle',
            path: 'tabelle',
            component: () => import('../Unterbringung/UnterbringungTabelle.vue'),
          },
          {
            name: 'Unterbringung Unterkünfte',
            path: 'unterkuenfte',
            component: () => import('../Unterbringung/UnterbringungHaeuser.vue'),
          },
        ],
      },
      {
        name: 'Verwaltung Veranstaltung Verpflegung',
        path: ':veranstaltungId/verpflegung',
        component: () => import('../Verpflegung/VeranstaltungVerpflegung.vue'),
        redirect: { name: 'Verpflegung Auswertung' },
        meta: {
          recht: 'verpflegung.ansehen',
          breadcrumbs: [detailCrumb],
        },
        children: [
          {
            name: 'Verpflegung Auswertung',
            path: 'auswertung',
            component: () => import('../Verpflegung/VerpflegungAuswertung.vue'),
          },
          {
            name: 'Verpflegung Unverträglichkeiten',
            path: 'unvertraeglichkeiten',
            component: () => import('../Verpflegung/Unvertraeglichkeiten.vue'),
          },
          {
            name: 'Verpflegung Essensplanung',
            path: 'essensplanung',
            component: () => import('../Verpflegung/Essensplanung.vue'),
          },
        ],
      },
      {
        name: 'Verpflegung Mahlzeit',
        path: ':veranstaltungId/verpflegung/mahlzeit/:mahlzeitId',
        component: () => import('../Verpflegung/VerpflegungMahlzeit.vue'),
        meta: {
          recht: 'verpflegung.ansehen',
          breadcrumbs: [
            detailCrumb,
            ({ params }) => ({
              text: 'Verpflegung',
              to: { name: 'Verpflegung Auswertung', params: { veranstaltungId: params.veranstaltungId } },
            }),
          ],
        },
      },
      {
        name: 'Verwaltung Veranstaltung T-Shirts',
        path: ':veranstaltungId/t-shirts',
        component: () => import('../Tshirts/VeranstaltungTshirts.vue'),
        redirect: { name: 'T-Shirts Bestellung' },
        meta: {
          recht: 'tshirts.ansehen',
          breadcrumbs: [detailCrumb],
        },
        children: [
          {
            name: 'T-Shirts Bestellung',
            path: 'bestellung',
            component: () => import('../Tshirts/Bestellung.vue'),
          },
          {
            name: 'T-Shirts Ausgabe',
            path: 'ausgabe',
            component: () => import('../Tshirts/Ausgabe.vue'),
          },
          {
            name: 'T-Shirts Bestand',
            path: 'bestand',
            component: () => import('../Tshirts/Bestand.vue'),
          },
        ],
      },
      {
        name: 'Verwaltung Veranstaltung Anwesenheit',
        path: ':veranstaltungId/anwesenheit',
        component: () => import('../Anwesenheit/VeranstaltungAnwesenheit.vue'),
        meta: {
          recht: 'anwesenheit.ansehen',
          breadcrumbs: [detailCrumb],
        },
      },
      {
        name: 'Verwaltung Veranstaltung E-Mails',
        path: ':veranstaltungId/e-mails',
        redirect: { name: 'E-Mails Gesendet' },
        meta: { recht: 'emails.ansehen', breadcrumbs: [detailCrumb] },
        children: [
          {
            name: 'E-Mails Gesendet',
            path: 'gesendet',
            component: () => import('../Emails/Gesendet.vue'),
            meta: { recht: 'emails.ansehen' },
          },
          {
            name: 'E-Mails Vorlagen',
            path: 'vorlagen',
            component: () => import('../Emails/Vorlagen.vue'),
            meta: { recht: 'emails.ansehen' },
          },
          {
            name: 'E-Mails Automatisch',
            path: 'automatisch',
            component: () => import('../Emails/Automatisch.vue'),
            meta: { recht: 'emails.ansehen' },
          },
          {
            name: 'E-Mails Aussehen',
            path: 'aussehen',
            component: () => import('../Emails/Aussehen.vue'),
            meta: { recht: 'emails.ansehen', detailseite: true },
          },
          {
            name: 'E-Mail Vorlage',
            path: 'vorlagen/:vorlageId',
            component: () => import('../Emails/VorlageBearbeiten.vue'),
            meta: {
              recht: 'emails.vorlagen',
              detailseite: true,
              breadcrumbs: [mailCrumb, ({ params }) => ({ text: 'Vorlagen', to: { name: 'E-Mails Vorlagen', params: { veranstaltungId: params.veranstaltungId } } })],
            },
          },
          {
            name: 'E-Mail Text',
            path: 'automatisch/:anlass',
            component: () => import('../Emails/AutomatischText.vue'),
            meta: {
              recht: 'emails.ansehen',
              detailseite: true,
              breadcrumbs: [
                mailCrumb,
                ({ params }) => ({ text: 'Automatische E-Mails', to: { name: 'E-Mails Automatisch', params: { veranstaltungId: params.veranstaltungId } } }),
              ],
            },
          },
          {
            name: 'E-Mail schreiben',
            path: 'schreiben/:rundmailId?',
            component: () => import('../Emails/Schreiben.vue'),
            meta: { recht: 'emails.bearbeiten', detailseite: true, breadcrumbs: [mailCrumb] },
          },
          {
            name: 'E-Mail prüfen',
            path: ':rundmailId/pruefen',
            component: () => import('../Emails/Pruefen.vue'),
            meta: { recht: 'emails.bearbeiten', detailseite: true, breadcrumbs: [mailCrumb] },
          },
          {
            name: 'E-Mail Bericht',
            path: ':rundmailId',
            component: () => import('../Emails/Bericht.vue'),
            meta: { recht: 'emails.ansehen', detailseite: true, breadcrumbs: [mailCrumb] },
          },
        ],
      },
      {
        name: 'Verwaltung Veranstaltung Finanzen',
        path: ':veranstaltungId/finanzen',
        redirect: { name: 'Finanzen Plan' },
        meta: { breadcrumbs: [detailCrumb] },
        children: [
          {
            name: 'Finanzen Plan',
            path: 'plan',
            component: () => import('../Finanzen/PlanUndIst.vue'),
            meta: { recht: 'finanzen.ansehen' },
          },
          {
            name: 'Finanzen Kalkulation',
            path: 'kalkulation',
            component: () => import('../Finanzen/Kalkulation.vue'),
            meta: { recht: 'finanzen.ansehen' },
          },
          {
            name: 'Finanzen Belege',
            path: 'belege',
            component: () => import('../Finanzen/Belege.vue'),
            meta: { recht: 'finanzen.ansehen' },
          },
          {
            name: 'Finanzen Reisekosten',
            path: 'reisekosten',
            component: () => import('../Finanzen/Reisekosten.vue'),
            meta: { recht: 'finanzen.ansehen' },
          },
          {
            name: 'Finanzen Kasse',
            path: 'kasse',
            component: () => import('../Finanzen/Kasse.vue'),
            meta: { recht: 'finanzen.ansehen' },
          },
          {
            name: 'Finanzen Kiosk',
            path: 'kiosk',
            component: () => import('../Finanzen/Kiosk.vue'),
            meta: { recht: 'kiosk.ansehen' },
          },
          {
            name: 'Finanzen Abrechnung',
            path: 'abrechnung',
            component: () => import('../Finanzen/Abrechnung.vue'),
            meta: { recht: 'finanzen.ansehen' },
          },
          {
            name: 'Finanzen Beleg zuordnen',
            path: 'belege/:belegId',
            component: () => import('../Finanzen/BelegZuordnen.vue'),
            meta: {
              recht: 'finanzen.bearbeiten',
              detailseite: true,
              breadcrumbs: [
                ({ params }) => ({ text: 'Finanzen', to: { name: 'Finanzen Plan', params: { veranstaltungId: params.veranstaltungId } } }),
                ({ params }) => ({ text: 'Belegeingang', to: { name: 'Finanzen Belege', params: { veranstaltungId: params.veranstaltungId }, query: { ansicht: 'eingang' } } }),
              ],
            },
          },
          {
            name: 'Reisekosten Sätze',
            path: 'reisekosten/saetze',
            component: () => import('../Finanzen/ReisekostenSaetze.vue'),
            meta: {
              recht: 'finanzen.ansehen',
              detailseite: true,
              breadcrumbs: [
                ({ params }) => ({ text: 'Finanzen', to: { name: 'Finanzen Plan', params: { veranstaltungId: params.veranstaltungId } } }),
                ({ params }) => ({ text: 'Reisekosten', to: { name: 'Finanzen Reisekosten', params: { veranstaltungId: params.veranstaltungId } } }),
              ],
            },
          },
          {
            name: 'Reisekosten prüfen',
            path: 'reisekosten/:reisekostenId',
            component: () => import('../Finanzen/ReisekostenPruefen.vue'),
            meta: {
              recht: 'finanzen.ansehen',
              detailseite: true,
              breadcrumbs: [
                ({ params }) => ({ text: 'Finanzen', to: { name: 'Finanzen Plan', params: { veranstaltungId: params.veranstaltungId } } }),
                ({ params }) => ({ text: 'Reisekosten', to: { name: 'Finanzen Reisekosten', params: { veranstaltungId: params.veranstaltungId } } }),
              ],
            },
          },
          {
            name: 'Finanzen Lauf',
            path: 'abrechnung/:laufId',
            component: () => import('../Finanzen/AbrechnungLauf.vue'),
            meta: {
              recht: 'finanzen.ansehen',
              detailseite: true,
              breadcrumbs: [
                ({ params }) => ({ text: 'Finanzen', to: { name: 'Finanzen Plan', params: { veranstaltungId: params.veranstaltungId } } }),
                ({ params }) => ({ text: 'Abrechnung', to: { name: 'Finanzen Abrechnung', params: { veranstaltungId: params.veranstaltungId } } }),
              ],
            },
          },
        ],
      },
      {
        name: 'Verwaltung Veranstaltung Exporte',
        path: ':veranstaltungId/exporte',
        component: () => import('./VeranstaltungExporte.vue'),
        meta: {
          recht: 'exporte.ansehen',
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
          recht: 'einstellungen.ansehen',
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
          {
            name: 'Verwaltung Veranstaltung T-Shirts Einstellungen',
            path: 't-shirts',
            component: () => import('./VeranstaltungTshirts.vue'),
            meta: { detailseite: true },
          },
          {
            name: 'Verwaltung Veranstaltung Team',
            path: 'team',
            component: () => import('./VeranstaltungTeam.vue'),
          },
        ],
      },
    ],
  },
]

export default veranstaltungRoutes
