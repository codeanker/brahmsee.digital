// Prettier ignored is because this file is generated
import { mergeRouters } from '../../trpc.js'

import { authenticationCodeAnfordernProcedure } from './authenticationCodeAnfordern.js'
import { authenticationCodeEinloesenProcedure } from './authenticationCodeEinloesen.js'
import { authenticationFaktorAbfragenRouter } from './authenticationFaktorAbfragen.js'
import { authenticationFaktorEinrichtenRouter } from './authenticationFaktorEinrichten.js'
import { authenticationLoginProcedure } from './authenticationLogin.js'
// Import Routes here - do not delete this line

export const authenticationRouter = mergeRouters(
  authenticationLoginProcedure,
  authenticationCodeAnfordernProcedure,
  authenticationCodeEinloesenProcedure,
  authenticationFaktorEinrichtenRouter,
  authenticationFaktorAbfragenRouter
  // Add Routes here - do not delete this line
)
