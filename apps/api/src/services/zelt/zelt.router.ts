import z from 'zod'

import { mergeRouters } from '../../trpc.js'
import { defineProtectedQueryProcedure } from '../../types/defineProcedure.js'
import { ladeEinsaetze } from './einsaetze.js'
import {
  zeltGetProcedure,
  zeltRemoveProcedure,
  zeltSpeichernProcedure,
  zeltTableProcedure,
  zeltZahlenProcedure,
} from './zeltbestand.js'
import { zelttypenProcedure, zelttypRemoveProcedure, zelttypSpeichernProcedure } from './zelttyp.js'
// Import Routes here - do not delete this line

const zeltEinsaetzeProcedure = defineProtectedQueryProcedure({
  key: 'einsaetze',
  recht: 'stammdaten.ansehen',
  inputSchema: z.void(),
  handler: () => ladeEinsaetze(),
})

export const zeltRouter = mergeRouters(
  zeltTableProcedure,
  zeltZahlenProcedure,
  zeltGetProcedure,
  zeltSpeichernProcedure,
  zeltRemoveProcedure,
  zeltEinsaetzeProcedure,
  zelttypenProcedure,
  zelttypSpeichernProcedure,
  zelttypRemoveProcedure
  // Add Routes here - do not delete this line
)
