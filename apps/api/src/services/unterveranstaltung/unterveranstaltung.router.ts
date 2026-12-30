// Prettier ignored is because this file is generated
import { mergeRouters } from '../../trpc.js'

import { unterveranstaltungDocumentsProcedure } from './unterveranstaltungDocuments.js'
import { unterveranstaltungGliederungCreateProcedure } from './unterveranstaltungGliederungCreate.js'
import { unterveranstaltungGliederungGetProcedure } from './unterveranstaltungGliederungGet.js'
import { unterveranstaltungGliederungPatchProcedure } from './unterveranstaltungGliederungPatch.js'
import { unterveranstaltungListProcedure } from './unterveranstaltungList.js'
import {
  unterveranstaltungMarketingGetProcedure,
  unterveranstaltungMarketingPatchProcedure,
} from './unterveranstaltungMarketing.js'
import { unterveranstaltungSummaryProcedure } from './unterveranstaltungSummary.js'
import { unterveranstaltungPublicGetProcedure } from './unterveranstaltungPublicGet.js'
import { unterveranstaltungVerwaltungCreateProcedure } from './unterveranstaltungVerwaltungCreate.js'
import { unterveranstaltungVerwaltungGetProcedure } from './unterveranstaltungVerwaltungGet.js'
import { unterveranstaltungVerwaltungPatchProcedure } from './unterveranstaltungVerwaltungPatch.js'

import { unterveranstaltungVorlageProcedure } from './unterveranstaltungVorlage.js'
// Import Routes here - do not delete this line

export const unterveranstaltungRouter = mergeRouters(
  unterveranstaltungGliederungCreateProcedure,
  unterveranstaltungGliederungPatchProcedure,
  unterveranstaltungGliederungGetProcedure,
  unterveranstaltungPublicGetProcedure,
  unterveranstaltungVerwaltungCreateProcedure,
  unterveranstaltungVerwaltungPatchProcedure,
  unterveranstaltungVerwaltungGetProcedure,
  unterveranstaltungListProcedure,
  unterveranstaltungSummaryProcedure,
  unterveranstaltungDocumentsProcedure,
  unterveranstaltungMarketingGetProcedure,
  unterveranstaltungMarketingPatchProcedure,
  unterveranstaltungVorlageProcedure
  // Add Routes here - do not delete this line
)
