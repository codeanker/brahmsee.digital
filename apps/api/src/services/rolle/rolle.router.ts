import { mergeRouters } from '../../trpc.js'
import { rolleGetProcedure } from './rolleGet.js'
import { rolleListProcedure, rolleVergebbarProcedure } from './rolleList.js'
import { rolleCreateProcedure, rollePatchProcedure, rolleRemoveProcedure } from './rolleSpeichern.js'
import { teamUebernehmenProcedure, teamVorlageProcedure } from './teamUebernehmen.js'
import { vergabeListProcedure, vergabePersonenProcedure, vergabeVeranstaltungenProcedure } from './vergabeList.js'
import { vergabeCreateProcedure, vergabePatchProcedure, vergabeRemoveProcedure } from './vergabeSpeichern.js'

export const rolleRouter = mergeRouters(
  rolleListProcedure,
  rolleVergebbarProcedure,
  rolleGetProcedure,
  rolleCreateProcedure,
  rollePatchProcedure,
  rolleRemoveProcedure,
  vergabeListProcedure,
  vergabePersonenProcedure,
  vergabeVeranstaltungenProcedure,
  vergabeCreateProcedure,
  vergabePatchProcedure,
  vergabeRemoveProcedure,
  teamVorlageProcedure,
  teamUebernehmenProcedure
)
