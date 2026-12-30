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
  // Adressen aus älteren E-Mails und Lesezeichen
  { path: '/my/anmeldungen', redirect: { name: 'Tickets' } },
  { path: '/my/persons', redirect: { name: 'Profil' } },
]

export default routesTeilnehmende
