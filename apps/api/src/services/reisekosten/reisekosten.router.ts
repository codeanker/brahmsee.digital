import { mergeRouters } from '../../trpc.js'
import {
  reisekostenAdressenProcedure,
  reisekostenEigeneProcedure,
  reisekostenEntwurfRemoveProcedure,
  reisekostenSpeichernProcedure,
  reisekostenStreckeProcedure,
} from './eigene.js'
import {
  reisekostenErlaubenProcedure,
  reisekostenFormularSendenProcedure,
  reisekostenFormularSpeichernProcedure,
  reisekostenFormularVorschauProcedure,
  reisekostenFreigabenProcedure,
} from './freigaben.js'
import {
  reisekostenFreigebenProcedure,
  reisekostenGetProcedure,
  reisekostenListProcedure,
  reisekostenZurueckweisenProcedure,
} from './pruefen.js'
import { reisekostenSaetzeProcedure, reisekostenSatzSpeichernProcedure } from './saetze.js'
// Import Routes here - do not delete this line

export const reisekostenRouter = mergeRouters(
  reisekostenSaetzeProcedure,
  reisekostenSatzSpeichernProcedure,
  reisekostenFreigabenProcedure,
  reisekostenErlaubenProcedure,
  reisekostenFormularSpeichernProcedure,
  reisekostenFormularSendenProcedure,
  reisekostenFormularVorschauProcedure,
  reisekostenEigeneProcedure,
  reisekostenAdressenProcedure,
  reisekostenStreckeProcedure,
  reisekostenSpeichernProcedure,
  reisekostenEntwurfRemoveProcedure,
  reisekostenListProcedure,
  reisekostenGetProcedure,
  reisekostenFreigebenProcedure,
  reisekostenZurueckweisenProcedure
  // Add Routes here - do not delete this line
)
