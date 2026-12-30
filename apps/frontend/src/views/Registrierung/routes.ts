import type { Route } from '@/router'

const meta = { public: true }

const routesRegistrierung: Route[] = [
  { name: 'Registrierung', path: '/registrierung', component: () => import('./Registrierung.vue'), meta },
  // Adressen aus älteren E-Mails
  { path: '/registrierung/gliederung', redirect: { name: 'Registrierung' } },
  { path: '/registrierung/teilnehmer', redirect: { name: 'Login' } },
  {
    name: 'Email bestätigen',
    path: '/registrierung/confirm/:activationToken',
    component: () => import('./EmailBestaetigen.vue'),
    meta,
  },
]

export default routesRegistrierung
