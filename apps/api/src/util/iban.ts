/** Kontonummern prüfen und kürzen. Die Datei hängt von nichts ab, weil das Frontend sie mitbenutzt. */

export const ibanOhneLeerzeichen = (iban: string) => iban.replace(/\s/g, '').toUpperCase()

/** Prüft Aufbau und Prüfziffer. Ob es das Konto gibt, lässt sich so nicht feststellen. */
export function istIban(eingabe: string) {
  const iban = ibanOhneLeerzeichen(eingabe)
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(iban) || (iban.startsWith('DE') && iban.length !== 22)) return false
  let rest = 0
  for (const zeichen of iban.slice(4) + iban.slice(0, 4)) {
    const wert = parseInt(zeichen, 36)
    rest = (rest * (wert > 9 ? 100 : 10) + wert) % 97
  }
  return rest === 1
}

/** Nur Anfang und Ende, z.B. „DE12 … 3456 00“ */
export const kurzeIban = (iban: string) => `${iban.slice(0, 4)} … ${iban.slice(-6, -2)} ${iban.slice(-2)}`

export const ibanInGruppen = (iban: string) => iban.replace(/(.{4})(?=.)/g, '$1 ')
