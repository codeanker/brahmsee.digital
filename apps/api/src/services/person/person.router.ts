// Prettier ignored is because this file is generated
import { mergeRouters } from '../../trpc.js'
import { personAuthenticatedGetProcedure } from './personAuthenticatedGet.js'
import { personBezugProcedure } from './personBezug.js'
import { personGetProcedure } from './personGet.js'
import { personFilterOptionsProcedure, personListProcedure } from './personList.js'
import { personVerwaltungPatchProcedure } from './personPatch.js'
import { personVerwaltungCreateProcedure } from './personVerwaltungCreate.js'
import { personVerwaltungRemoveProcedure } from './personVerwaltungRemove.js'
import { personZusammenfuehrenProcedure } from './personZusammenfuehren.js'
import { personEigeneCreateProcedure, personEigeneListProcedure, personEigeneRemoveProcedure } from './personEigene.js'
// Import Routes here - do not delete this line

export const personRouter = mergeRouters(
  personAuthenticatedGetProcedure,
  personVerwaltungCreateProcedure,
  personListProcedure,
  personFilterOptionsProcedure,
  personGetProcedure,
  personVerwaltungPatchProcedure,
  personVerwaltungRemoveProcedure,
  personBezugProcedure,
  personZusammenfuehrenProcedure,
  personEigeneListProcedure,
  personEigeneCreateProcedure,
  personEigeneRemoveProcedure,
  // Add Routes here - do not delete this line
)
