import type { Route } from '../../router'

const meta = { public: true }

const routesAuth: Route[] = [
  { path: '/', redirect: { name: 'Login' } },
  { name: 'Login', path: '/login', component: () => import('./Login.vue'), meta },
  { name: 'LoginVerwaltung', path: '/login/verwaltung', component: () => import('./LoginVerwaltung.vue'), meta },
  { name: 'PasswortReset', path: '/password-reset', component: () => import('./PasswordResetRequest.vue'), meta },
  { name: 'PasswortResetToken', path: '/password-reset/:token', component: () => import('./PasswordReset.vue'), meta },
]

export default routesAuth
