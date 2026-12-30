import routesAccount from './Accounts/routes'
import routesBerechtigungen from './Berechtigungen/routes'
import gliederungRoutes from './Gliederungen/routes'
import orteRoutes from './Orte/routes'
import routesPerson from './Persons/routes'
import veranstaltungRoutes from './Veranstaltungen/routes'
import zelteRoutes from './Zelte/routes'

import type { Route } from '@/router'

const routesVerwaltung: Route[] = [
  {
    name: 'Verwaltung',
    path: '/verwaltung',
    redirect: { name: 'Dashboard' },
    children: [
      ...gliederungRoutes,
      ...orteRoutes,
      ...zelteRoutes,
      ...routesPerson,
      ...veranstaltungRoutes,
      ...routesAccount,
      ...routesBerechtigungen,
    ],
  },
]

export default routesVerwaltung
