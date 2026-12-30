import type { Route } from '@/router'

const routesAusschreibungen: Route[] = [
  {
    name: 'Veranstaltung',
    path: '/veranstaltung/:publicReadToken',
    redirect: (to) => {
      return { path: `/veranstaltung/${to.params.publicReadToken}/programm` }
    },
    component: () => import('@/layouts/AnmeldungLayout.vue'),
    children: [
      {
        name: 'Public Programm',
        path: 'programm',
        component: () => import('./PublicProgrammView.vue'),
        meta: {
          public: true,
          hidePublicHeaderBgOnMobile: true,
          useFullheight: true,
        },
      },
    ],
  },
  {
    name: 'Ausschreibung',
    path: '/ausschreibung/:unterveranstaltungId',
    component: () => import('@/layouts/AnmeldungLayout.vue'),
    children: [
      {
        name: 'Public Landing',
        path: '',
        component: () => import('./PublicLanding.vue'),
        meta: {
          public: true,
        },
      },
    ],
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
