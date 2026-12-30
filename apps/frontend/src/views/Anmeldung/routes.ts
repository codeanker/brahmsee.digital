import type { Route } from '@/router'

const routesAusschreibungen: Route[] = [
  {
    name: 'Public Programm',
    path: '/veranstaltung/:publicReadToken/programm',
    alias: '/veranstaltung/:publicReadToken',
    component: () => import('./PublicProgrammView.vue'),
    meta: { public: true },
  },
  {
    name: 'Public Landing',
    path: '/ausschreibung/:unterveranstaltungId',
    component: () => import('./PublicLanding.vue'),
    meta: { public: true },
  },
  {
    name: 'Public Anmeldung',
    path: '/ausschreibung/:unterveranstaltungId/anmeldung',
    component: () => import('./AnmeldungView.vue'),
    meta: { public: true },
  },
  {
    // Der Link steht in E-Mails, die Adresse bleibt deshalb
    name: 'Public Anmeldung Foto',
    path: '/ausschreibung/:unterveranstaltungId/anmeldung/:anmeldungId/foto-upload',
    component: () => import('./AnmeldungFotoView.vue'),
    meta: { public: true },
  },
]

export default routesAusschreibungen
