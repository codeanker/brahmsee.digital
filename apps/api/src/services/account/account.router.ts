// Prettier ignored is because this file is generated
import { mergeRouters } from '../../trpc.js'

import { accountActivateProcedure } from './accountActivate.js'
import { accountEmailConfirmProcedure } from './accountEmailConfirm.js'
import { accountEmailConfirmRequestProcedure } from './accountEmailConfirmRequest.js'
import { accountFaktorRouter } from './accountFaktor.js'
import { accountGliederungCreateProcedure } from './accountGliederungCreate.js'
import { accountPasswordResetProcedure } from './accountPasswordReset.js'
import { accountPasswordResetRequestProcedure } from './accountPasswordResetRequest.js'
import { accountPasswordResetValidateProcedure } from './accountPasswordResetToken.js'
import { accountVerwaltungCreateProcedure } from './accountVerwaltungCreate.js'
import { accountVerwaltungGetProcedure } from './accountVerwaltungGet.js'
import { accountVerwaltungListProcedure } from './accountVerwaltungList.js'
import { accountVerwaltungPatchProcedure } from './accountVerwaltungPatch.js'
import { accountVerwaltungRemoveProcedure } from './accountVerwaltungRemove.js'
import {
  accountBenachrichtigungenProcedure,
  accountEmailAendernProcedure,
  accountEmailCodeAnfordernProcedure,
  accountLoeschenProcedure,
} from './accountEigenes.js'
// Import Routes here - do not delete this line

export const accountRouter = mergeRouters(
  accountActivateProcedure,
  accountVerwaltungCreateProcedure,
  accountVerwaltungGetProcedure,
  accountVerwaltungListProcedure,
  accountVerwaltungPatchProcedure,
  accountEmailConfirmRequestProcedure,
  accountEmailConfirmProcedure,
  accountPasswordResetRequestProcedure,
  accountPasswordResetValidateProcedure,
  accountPasswordResetProcedure,
  accountVerwaltungRemoveProcedure,
  accountGliederungCreateProcedure,
  accountEmailCodeAnfordernProcedure,
  accountEmailAendernProcedure,
  accountLoeschenProcedure,
  accountBenachrichtigungenProcedure,
  accountFaktorRouter
  // Add Routes here - do not delete this line
)
