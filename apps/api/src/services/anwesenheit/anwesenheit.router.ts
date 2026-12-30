import { mergeRouters } from '../../trpc.js'
import { anwesenheitAbhakenProcedure } from './anwesenheitAbhaken.js'
import { anwesenheitErwartetProcedure } from './anwesenheitErwartet.js'
import { anwesenheitListProcedure } from './anwesenheitList.js'
// Import Routes here - do not delete this line

export const anwesenheitRouter = mergeRouters(
  anwesenheitListProcedure,
  anwesenheitAbhakenProcedure,
  anwesenheitErwartetProcedure
  // Add Routes here - do not delete this line
)
