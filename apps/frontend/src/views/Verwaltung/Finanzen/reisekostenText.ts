import { mehrzahl } from '@/helpers/mehrzahl'

/** Meldung nach dem Verschicken der Formulare. Ohne Konto kann niemand das Formular öffnen. */
export function sendeErgebnis({ verschickt, ohneKonto }: { verschickt: number; ohneKonto: string[] }) {
  const teile = [
    verschickt > 0 && `${mehrzahl(verschickt, 'Formular', 'Formulare')} verschickt.`,
    ohneKonto.length > 0 && `Ohne Konto, deshalb nicht verschickt: ${ohneKonto.join(', ')}.`,
  ]
  return teile.filter(Boolean).join(' ')
}
