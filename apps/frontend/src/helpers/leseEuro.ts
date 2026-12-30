/** Liest einen getippten Betrag als ganze Cent, z.B. „1.234,5“ oder „12.50“. Ohne Zahl ist das Ergebnis `null`. */
export function leseEuro(text: string): number | null {
  const roh = text.replace(/[\s€]/g, '')
  // Mit Komma sind Punkte Trennzeichen für Tausender, ohne Komma trennt nur ein Punkt vor drei Ziffern
  const zahl = roh.includes(',') ? roh.replace(/\./g, '').replace(',', '.') : roh.replace(/\.(?=\d{3}(\.|$))/g, '')
  return /^\d+(\.\d*)?$|^\.\d+$/.test(zahl) ? Math.round(Number(zahl) * 100) : null
}

/** Schreibt Cent so, wie sie in einem Feld stehen: „1234,50“ */
export const schreibeEuro = (cent: number) => (cent / 100).toFixed(2).replace('.', ',')
