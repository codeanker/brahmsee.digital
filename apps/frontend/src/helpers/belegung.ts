/** Belegte Plätze in Prozent, gerundet. Ohne Plätze ist das Ergebnis 0. */
export function belegungInProzent(belegt: number, plaetze: number): number {
  if (plaetze <= 0) return 0
  return Math.round((belegt / plaetze) * 100)
}
