import { mergeRouters } from '../../trpc.js'
import {
  abrechnungAngabenPatchProcedure,
  abrechnungAnlegenProcedure,
  abrechnungBetragPatchProcedure,
  abrechnungFestschreibenProcedure,
  abrechnungGetProcedure,
  abrechnungListProcedure,
  abrechnungPersonenProcedure,
  abrechnungVerwerfenProcedure,
} from './abrechnung.js'
// Import Routes here - do not delete this line

export const abrechnungRouter = mergeRouters(
  abrechnungListProcedure,
  abrechnungGetProcedure,
  abrechnungAnlegenProcedure,
  abrechnungAngabenPatchProcedure,
  abrechnungBetragPatchProcedure,
  abrechnungPersonenProcedure,
  abrechnungVerwerfenProcedure,
  abrechnungFestschreibenProcedure
  // Add Routes here - do not delete this line
)
