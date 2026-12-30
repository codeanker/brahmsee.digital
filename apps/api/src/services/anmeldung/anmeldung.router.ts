// Prettier ignored is because this file is generated
import { mergeRouters } from '../../trpc.js'
import { anmeldungAccessTokenValidateProcedure } from './anmeldungAccessTokenValidate.js'
import { anmeldungDetailProcedure } from './anmeldungDetail.js'
import { anmeldungFotoErinnerungProcedure } from './anmeldungFotoErinnerung.js'
import { anmeldungFotoUploadProcedure } from './anmeldungFotoUpload.js'

import { anmeldungGetProcedure } from './anmeldungGet.js'
import { anmeldungGliederungPatchProcedure } from './anmeldungGliederungPatch.js'
import { anmeldungCountProcedure, anmeldungFilterOptionsProcedure, anmeldungListProcedure } from './anmeldungList.js'
import { anmeldungPublicCreateProcedure } from './anmeldungPublicCreate.js'
import { anmeldungTeilnehmerStornoProcedure } from './anmeldungTeilnehmerStorno.js'
import {
  anmeldungNotizCreateProcedure,
  anmeldungNotizRemoveProcedure,
  anmeldungVerlaufProcedure,
} from './anmeldungVerlauf.js'
import { anmeldungVerpflegungPatchProcedure } from './anmeldungVerpflegungPatch.js'
import { anmeldungVerwaltungAblehnenProcedure } from './anmeldungVerwaltungAblehnen.js'
import { anmeldungVerwaltungAnnehmenProcedure } from './anmeldungVerwaltungAnnehmen.js'
import { anmeldungVerwaltungPatchProcedure } from './anmeldungVerwaltungPatch.js'
import { anmeldungAbmeldungPatchProcedure, anmeldungVerwaltungStornoProcedure } from './anmeldungVerwaltungStorno.js'
import { anmeldungVerwaltungCreateProcedure, anmeldungMoeglicheAusschreibungenProcedure } from './anmeldungVerwaltungCreate.js'
import { anmeldungZuordnenProcedure } from './anmeldungZuordnen.js'
import { anmeldungBemerkungPatchProcedure, anmeldungTicketsProcedure } from './anmeldungTickets.js'
// Import Routes here - do not delete this line

export const anmeldungRouter = mergeRouters(
  anmeldungPublicCreateProcedure,
  anmeldungTeilnehmerStornoProcedure,
  anmeldungVerwaltungAblehnenProcedure,
  anmeldungVerwaltungAnnehmenProcedure,
  anmeldungVerwaltungStornoProcedure,
  anmeldungAbmeldungPatchProcedure,
  anmeldungVerwaltungPatchProcedure,
  anmeldungGliederungPatchProcedure,
  anmeldungCountProcedure,
  anmeldungListProcedure,
  anmeldungFilterOptionsProcedure,
  anmeldungGetProcedure,
  anmeldungZuordnenProcedure,
  anmeldungAccessTokenValidateProcedure,
  anmeldungFotoUploadProcedure,
  anmeldungDetailProcedure,
  anmeldungVerlaufProcedure,
  anmeldungNotizCreateProcedure,
  anmeldungNotizRemoveProcedure,
  anmeldungVerpflegungPatchProcedure,
  anmeldungFotoErinnerungProcedure,
  anmeldungMoeglicheAusschreibungenProcedure,
  anmeldungVerwaltungCreateProcedure,
  anmeldungTicketsProcedure,
  anmeldungBemerkungPatchProcedure,
  // Add Routes here - do not delete this line
)
