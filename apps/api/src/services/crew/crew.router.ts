import { mergeRouters } from '../../trpc.js'
import { crewGetProcedure, crewPersonenProcedure } from './crewGet.js'
import {
  crewAufgabenProcedure,
  crewMahlzeitProcedure,
  crewPatchProcedure,
  crewPersonCreateProcedure,
} from './crewPatch.js'
// Import Routes here - do not delete this line

export const crewRouter = mergeRouters(
  crewGetProcedure,
  crewPersonenProcedure,
  crewPatchProcedure,
  crewMahlzeitProcedure,
  crewPersonCreateProcedure,
  crewAufgabenProcedure
  // Add Routes here - do not delete this line
)
