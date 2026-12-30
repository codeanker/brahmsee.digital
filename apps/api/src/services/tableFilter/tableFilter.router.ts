import { mergeRouters } from '../../trpc.js'
import { tableFilterListProcedure } from './tableFilterList.js'
import { tableFilterRemoveProcedure } from './tableFilterRemove.js'
import { tableFilterSaveProcedure } from './tableFilterSave.js'

export const tableFilterRouter = mergeRouters(
  tableFilterListProcedure,
  tableFilterSaveProcedure,
  tableFilterRemoveProcedure
)
