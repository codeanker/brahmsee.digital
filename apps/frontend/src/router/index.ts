import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'

import authenticationGuard from './authenticationGuard'

import { istTeilnehmend, type RechtOderIrgendeins } from '@/composables/useRechte'

import routesPublicAnmeldung from '@/views/Anmeldung/routes'
import routesTeilnehmende from '@/views/Teilnehmende/routes'
import routesDevelopment from '@/views/Development/routes'
import routesAuth from '@/views/Login/routes'
import { routesPublic } from '@/views/Public/routes'
import routesRegistrierung from '@/views/Registrierung/routes'
import { routesUnterveranstaltung } from '@/views/Unterveranstaltung/routes'
import routesActivity from '@/views/Verwaltung/Activity/routes'
import routesVerwaltung from '@/views/Verwaltung/routes'
import routesAnfragen from '@/views/Anfragen/routes'
import routesConfirm from '@/views/Confirm/routes'

export type Route = RouteRecordRaw & {
  meta?: {
    public?: boolean
    /** Ohne Angabe darf jeder angemeldete Account die Seite öffnen, die Daten schützt der Server */
    recht?: RechtOderIrgendeins | 'systemAdmin'
    /** Das Recht muss in der Veranstaltung aus der Adresse gelten */
    inVeranstaltung?: boolean
  }
}

const routes: Route[] = [
  ...routesAuth,
  ...routesPublic,
  ...routesPublicAnmeldung,
  ...routesRegistrierung,
  ...routesConfirm,
  ...routesAnfragen,
  {
    path: '/',
    redirect: { name: 'Login' },
    component: () => import('../layouts/BaseLayout.vue'),
    children: [
      ...routesVerwaltung,
      ...routesTeilnehmende,
      ...routesDevelopment,
      ...routesUnterveranstaltung,
      ...routesActivity,
      {
        name: 'Dashboard',
        path: '/dashboard',
        component: () => import('../views/Dashboard/Dashboard.vue'),
        // Teilnehmende verwalten keine Veranstaltungen, für sie beginnt die App bei den eigenen Tickets
        beforeEnter: () => (istTeilnehmend() ? { name: 'Start' } : true),
      },
    ],
  },
  {
    path: '/:pfad(.*)*',
    component: () => import('@/components/UIComponents/NichtGefunden.vue'),
    meta: { public: true },
  },
]

const router = createRouter({
  history: createWebHistory(),
  routes,
})

router.beforeEach(authenticationGuard())

export default router
