import type { Route } from '@/router'

const routesTeilnehmende: Route[] = [
  {
    name: 'Start',
    path: '/start',
    component: () => import('./StartView.vue'),
  },
  {
    name: 'Tickets',
    path: '/tickets/:anmeldungId?',
    component: () => import('./TicketsView.vue'),
    meta: { detailseite: true, breadcrumbs: [{ text: 'Tickets' }] },
  },
  {
    name: 'Programm',
    path: '/programm',
    component: () => import('./ProgrammView.vue'),
    meta: { breadcrumbs: [{ text: 'Programm' }] },
  },
  {
    name: 'Profil',
    path: '/profil/:personId?',
    component: () => import('./ProfilView.vue'),
    meta: { detailseite: true, breadcrumbs: [{ text: 'Profil' }] },
  },
  {
    name: 'Meine Anmeldung',
    path: '/my/anmeldungen/:anmeldungId',
    component: () => import('@/views/Anmeldungen/AnmeldungDetail.vue'),
    meta: { detailseite: true, breadcrumbs: [{ text: 'Tickets', to: { name: 'Tickets' } }] },
  },
  {
    name: 'Anmeldung zuordnen',
    path: '/my/anmeldung-zuordnen',
    component: () => import('./AnmeldungZuordnen.vue'),
    meta: { breadcrumbs: [{ text: 'Tickets', to: { name: 'Tickets' } }] },
  },
  {
    name: 'Reisekosten Formular',
    path: '/reisekosten/:freigabeId',
    component: () => import('./Reisekosten/ReisekostenView.vue'),
    meta: { detailseite: true, ohneLeiste: true, breadcrumbs: [{ text: 'Start', to: { name: 'Start' } }] },
  },
  {
    name: 'Meine Belege',
    path: '/belege',
    component: () => import('./Belege/MeineBelege.vue'),
    meta: { breadcrumbs: [{ text: 'Meine Belege' }] },
  },
  {
    name: 'Neuer Beleg',
    path: '/belege/neu',
    component: () => import('./Belege/BelegNeu.vue'),
    meta: { detailseite: true, ohneLeiste: true, breadcrumbs: [{ text: 'Meine Belege', to: { name: 'Meine Belege' } }] },
  },
  {
    name: 'Auslage einreichen',
    path: '/belege/:belegId',
    component: () => import('./Belege/AuslageEinreichen.vue'),
    meta: { detailseite: true, ohneLeiste: true, breadcrumbs: [{ text: 'Meine Belege', to: { name: 'Meine Belege' } }] },
  },
  {
    name: 'Mein Login',
    path: '/mein-login',
    component: () => import('@/views/Login/MeinLogin.vue'),
    meta: { detailseite: true, breadcrumbs: [{ text: 'Mein Login' }] },
  },
  // Adressen aus älteren E-Mails und Lesezeichen
  { path: '/my/anmeldungen', redirect: { name: 'Tickets' } },
  { path: '/my/persons', redirect: { name: 'Profil' } },
]

export default routesTeilnehmende
