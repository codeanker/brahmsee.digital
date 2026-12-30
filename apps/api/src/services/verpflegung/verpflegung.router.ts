import { mergeRouters } from '../../trpc.js'
import { essensortSetzenProcedure, orteUndSchichtenProcedure, schichtSetzenProcedure } from './planen.js'
import { verpflegungGetProcedure } from './verpflegungGet.js'
// Import Routes here - do not delete this line

export const verpflegungRouter = mergeRouters(
  verpflegungGetProcedure,
  orteUndSchichtenProcedure,
  essensortSetzenProcedure,
  schichtSetzenProcedure
  // Add Routes here - do not delete this line
)
