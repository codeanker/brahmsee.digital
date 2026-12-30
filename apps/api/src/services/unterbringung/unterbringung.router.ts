import { mergeRouters } from '../../trpc.js'
import { belegenProcedure, schlafplatzPatchProcedure } from './belegen.js'
import { raeumeCreateProcedure, raeumeRemoveProcedure, raumPatchProcedure, zelteAufstellenProcedure } from './raum.js'
import { unterbringungGetProcedure } from './unterbringungGet.js'
import {
  unterkuenfteUebernehmenProcedure,
  unterkuenfteVorlageProcedure,
  unterkunftCreateProcedure,
  unterkunftPatchProcedure,
  unterkunftRemoveProcedure,
} from './unterkunft.js'
import { veranstaltungZelteProcedure, zelteEinplanenProcedure } from './zelte.js'
// Import Routes here - do not delete this line

export const unterbringungRouter = mergeRouters(
  unterbringungGetProcedure,
  unterkunftCreateProcedure,
  unterkunftPatchProcedure,
  unterkunftRemoveProcedure,
  unterkuenfteVorlageProcedure,
  unterkuenfteUebernehmenProcedure,
  raeumeCreateProcedure,
  zelteAufstellenProcedure,
  raumPatchProcedure,
  raeumeRemoveProcedure,
  belegenProcedure,
  schlafplatzPatchProcedure,
  veranstaltungZelteProcedure,
  zelteEinplanenProcedure
  // Add Routes here - do not delete this line
)
