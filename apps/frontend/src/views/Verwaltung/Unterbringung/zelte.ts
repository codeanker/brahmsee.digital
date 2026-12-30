import { mehrzahl } from '@/helpers/mehrzahl'
import type { RouterOutput } from '@codeanker/api'

export type Zelt = RouterOutput['unterbringung']['zelte'][number]

type Posten = { anzahl: number; plaetze: number; flaeche: number; gewicht: number }

export const zelteSumme = (posten: Posten[]) =>
  posten.reduce(
    (summe, { anzahl, plaetze, flaeche, gewicht }) => ({
      anzahl: summe.anzahl + anzahl,
      plaetze: summe.plaetze + anzahl * plaetze,
      flaeche: summe.flaeche + anzahl * flaeche,
      gewicht: summe.gewicht + anzahl * gewicht,
    }),
    { anzahl: 0, plaetze: 0, flaeche: 0, gewicht: 0 }
  )

export const flaecheText = (flaeche: number) =>
  `${flaeche.toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} m²`
export const gewichtText = (gewicht: number) => `${gewicht.toLocaleString('de-DE')} kg`

/** Meldung nach dem Einplanen */
export const angefragtText = (angefragt: number) =>
  angefragt > 0 ? `Zelte eingeplant, ${mehrzahl(angefragt, 'Gliederung', 'Gliederungen')} angefragt` : 'Zelte eingeplant'
