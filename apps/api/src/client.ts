import type { inferRouterInputs, inferRouterOutputs } from '@trpc/server'

import type { appRouter } from './index.js'

export type * from '@prisma/client'

export type AppRouter = typeof appRouter
export type { TKontaktSchema } from './services/kontakt/schema/kontakt.schema.js'
export type { TAccountSchema } from './services/account/schema/account.schema.js'
export type { TPersonSchema } from './services/person/schema/person.schema.js'
export type RouterInput = inferRouterInputs<AppRouter>
export type RouterOutput = inferRouterOutputs<AppRouter>

export * from './rechte.js'
export * from './services/crew/angabe.js'
export * from './services/crew/aufenthalt.js'
export * from './services/tshirt/rechnen.js'
export * from './services/abrechnung/namen.js'
export * from './services/abrechnung/rechnen.js'
export * from './services/anmeldung/abmeldung.js'
export * from './services/email/inhalt.js'
export * from './services/finanzen/rechnen.js'
export * from './services/reisekosten/rechnen.js'
export * from './services/verpflegung/unvertraeglich.js'
export * from './util/iban.js'
export * from './types/enums/index.js'
export * from './types/enums/mappings/index.js'

export type * from './types/defineTableProcedure.js'
