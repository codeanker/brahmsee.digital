import { mergeRouters } from '../../trpc.js'
import * as einstellungen from './einstellungen.js'
import * as rundmail from './rundmail.js'

export const emailRouter = mergeRouters(
  rundmail.emailTableProcedure,
  rundmail.emailVomLandesverbandProcedure,
  rundmail.emailVomLandesverbandGetProcedure,
  rundmail.emailOptionenProcedure,
  rundmail.emailGetProcedure,
  rundmail.emailSpeichernProcedure,
  rundmail.emailRemoveProcedure,
  rundmail.emailEmpfaengerProcedure,
  rundmail.emailVorschauProcedure,
  rundmail.emailTestSendenProcedure,
  rundmail.emailSendenProcedure,
  rundmail.emailPlanungAufhebenProcedure,
  rundmail.emailNichtZugestelltProcedure,
  rundmail.emailAdresseAendernProcedure,
  rundmail.emailNochmalSendenProcedure,
  einstellungen.emailVorlagenProcedure,
  einstellungen.emailVorlageSpeichernProcedure,
  einstellungen.emailVorlageRemoveProcedure,
  einstellungen.emailAutomatischeProcedure,
  einstellungen.emailAutomatischPatchProcedure,
  einstellungen.emailAutomatischVorschauProcedure,
  einstellungen.emailAussehenGetProcedure,
  einstellungen.emailAussehenPatchProcedure,
  einstellungen.emailAussehenVorschauProcedure,
  einstellungen.emailBildAnlegenProcedure
)
