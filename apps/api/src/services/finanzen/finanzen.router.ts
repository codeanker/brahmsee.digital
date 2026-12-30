import { mergeRouters } from '../../trpc.js'
import {
  finanzenAuszahlenProcedure,
  finanzenAuszahlungGetProcedure,
  finanzenKontoPatchProcedure,
  finanzenSepaProcedure,
} from './auszahlung.js'
import {
  finanzenAuslageEinreichenProcedure,
  finanzenBankverbindungPatchProcedure,
  finanzenBelegCreateProcedure,
  finanzenBelegDateiProcedure,
  finanzenBelegRemoveProcedure,
  finanzenEigeneBelegeProcedure,
  finanzenEigenerBelegRemoveProcedure,
  finanzenEingangProcedure,
} from './belege.js'
import {
  finanzenAuslageAblehnenProcedure,
  finanzenAuslageBuchenProcedure,
  finanzenBelegZuordnenProcedure,
  finanzenBuchungCreateProcedure,
  finanzenBuchungenProcedure,
  finanzenGegenbuchungProcedure,
  finanzenIbanProcedure,
  finanzenIbanSetzenProcedure,
  finanzenPersonenProcedure,
} from './buchungen.js'
import { finanzenKassePatchProcedure, finanzenKasseProcedure, finanzenKasseZaehlenProcedure } from './kasse.js'
import {
  kioskAbschlussZuruecknehmenProcedure,
  kioskAbschliessenProcedure,
  kioskArtikelPatchProcedure,
  kioskGetProcedure,
} from './kiosk.js'
import {
  finanzenAnlegenProcedure,
  finanzenGetProcedure,
  finanzenKalkulationPatchProcedure,
  finanzenPostenRemoveProcedure,
  finanzenPostenSpeichernProcedure,
  finanzenSchlafplaetzeVorschlagProcedure,
  finanzenUebernehmenProcedure,
} from './plan.js'
// Import Routes here - do not delete this line

export const finanzenRouter = mergeRouters(
  finanzenGetProcedure,
  finanzenAnlegenProcedure,
  finanzenKalkulationPatchProcedure,
  finanzenSchlafplaetzeVorschlagProcedure,
  finanzenUebernehmenProcedure,
  finanzenPostenSpeichernProcedure,
  finanzenPostenRemoveProcedure,
  finanzenBuchungenProcedure,
  finanzenPersonenProcedure,
  finanzenBuchungCreateProcedure,
  finanzenBelegZuordnenProcedure,
  finanzenAuslageBuchenProcedure,
  finanzenAuslageAblehnenProcedure,
  finanzenGegenbuchungProcedure,
  finanzenIbanProcedure,
  finanzenIbanSetzenProcedure,
  finanzenBelegDateiProcedure,
  finanzenBelegCreateProcedure,
  finanzenAuslageEinreichenProcedure,
  finanzenEigeneBelegeProcedure,
  finanzenBankverbindungPatchProcedure,
  finanzenEigenerBelegRemoveProcedure,
  finanzenEingangProcedure,
  finanzenBelegRemoveProcedure,
  finanzenKasseProcedure,
  finanzenKassePatchProcedure,
  finanzenKasseZaehlenProcedure,
  kioskGetProcedure,
  kioskArtikelPatchProcedure,
  kioskAbschliessenProcedure,
  kioskAbschlussZuruecknehmenProcedure,
  finanzenAuszahlungGetProcedure,
  finanzenKontoPatchProcedure,
  finanzenAuszahlenProcedure,
  finanzenSepaProcedure
  // Add Routes here - do not delete this line
)
