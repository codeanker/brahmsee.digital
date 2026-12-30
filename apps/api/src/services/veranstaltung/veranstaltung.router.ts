// Prettier ignored is because this file is generated
import { mergeRouters } from '../../trpc.js'
import { veranstaltungListProcedure } from './veranstaltung.list.js'
import { veranstaltungTableProcedure } from './veranstaltung.table.js'
import { veranstaltungAusschreibungenProcedure } from './veranstaltungAusschreibungen.js'
import { veranstaltungExporteProcedure } from './veranstaltungExporte.js'
import { veranstaltungStornoPatchProcedure } from './veranstaltungStorno.js'
import { veranstaltungUebersichtProcedure } from './veranstaltungUebersicht.js'
import { veranstaltungVerwaltungRemoveProcedure } from './veranstaltungVerwaltungRemove.js'
import { veranstaltungPublicGetProcedure } from './veranstaltungPublicGet.js'
import { veranstaltungVerwaltungCreateProcedure } from './veranstaltungVerwaltungCreate.js'
import { veranstaltungVerwaltungGetProcedure } from './veranstaltungVerwaltungGet.js'
import { veranstaltungVerwaltungPatchProcedure } from './veranstaltungVerwaltungPatch.js'
// Import Routes here - do not delete this line

export const veranstaltungRouter = mergeRouters(
  veranstaltungListProcedure,
  veranstaltungAusschreibungenProcedure,
  veranstaltungUebersichtProcedure,
  veranstaltungExporteProcedure,
  veranstaltungStornoPatchProcedure,
  veranstaltungVerwaltungRemoveProcedure,
  veranstaltungTableProcedure,
  veranstaltungVerwaltungCreateProcedure,
  veranstaltungVerwaltungGetProcedure,
  veranstaltungVerwaltungPatchProcedure,
  veranstaltungPublicGetProcedure
  // Add Routes here - do not delete this line
)
