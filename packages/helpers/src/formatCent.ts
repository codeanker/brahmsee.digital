const mitCent = new Intl.NumberFormat('de', { style: 'currency', currency: 'EUR' })
const ganzeEuro = new Intl.NumberFormat('de', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 })

/**
 * Schreibt einen Betrag in Cent als Euro. Alle Beträge liegen in ganzen Cent vor.
 * @example
 * formatCent(123456) // '1.234,56 €'
 * formatCent(-785000, { ganz: true }) // '−7.850 €'
 * formatCent(9800, { vorzeichen: true }) // '+98,00 €'
 */
export function formatCent(cent: number, { ganz = false, vorzeichen = false } = {}): string {
  const text = (ganz ? ganzeEuro : mitCent).format(Math.abs(cent) / 100)
  // Rundet der Betrag auf 0, steht kein Vorzeichen davor
  if (!/[1-9]/.test(text)) return text
  return cent < 0 ? `−${text}` : vorzeichen ? `+${text}` : text
}
