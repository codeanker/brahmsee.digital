import { mergeRouters } from '../../trpc.js'
import {
  tshirtAusgabeProcedure,
  tshirtBestellungProcedure,
  tshirtBuchungRemoveProcedure,
  tshirtDruckereiProcedure,
  tshirtReserveProcedure,
  tshirtVerkaufProcedure,
  tshirtZaehlungProcedure,
} from './tshirtBuchen.js'
import { tshirtEinstellungenPatchProcedure } from './tshirtEinstellungen.js'
import { tshirtEinstellungenGetProcedure, tshirtGetProcedure } from './tshirtGet.js'
import { tshirtAnmeldungPatchProcedure, tshirtEigenePatchProcedure, tshirtNachfragenProcedure } from './tshirtGroesse.js'
// Import Routes here - do not delete this line

export const tshirtRouter = mergeRouters(
  tshirtGetProcedure,
  tshirtEinstellungenGetProcedure,
  tshirtEinstellungenPatchProcedure,
  tshirtReserveProcedure,
  tshirtDruckereiProcedure,
  tshirtBestellungProcedure,
  tshirtAusgabeProcedure,
  tshirtVerkaufProcedure,
  tshirtZaehlungProcedure,
  tshirtBuchungRemoveProcedure,
  tshirtNachfragenProcedure,
  tshirtEigenePatchProcedure,
  tshirtAnmeldungPatchProcedure
  // Add Routes here - do not delete this line
)
