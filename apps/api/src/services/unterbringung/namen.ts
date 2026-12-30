/** Zählt eine Bezeichnung weiter: „Zimmer 111“ mit Anzahl 3 ergibt Zimmer 111, 112 und 113 */
export function fortlaufendeNamen(bezeichnung: string, anzahl: number): string[] {
  const text = bezeichnung.trim()
  if (anzahl === 1) return [text]
  const treffer = /^(.*?)(\d+)$/.exec(text)
  const [vorne, start] = treffer ? [treffer[1]!, Number(treffer[2])] : [`${text} `, 1]
  return Array.from({ length: anzahl }, (_, i) => `${vorne}${start + i}`)
}

/** Nummer, mit der die nächsten Zelte einer Veranstaltung beginnen */
export function naechsteZeltnummer(namen: string[]): number {
  return Math.max(0, ...namen.map((name) => Number(/^Zelt (\d+)$/.exec(name)?.[1] ?? 0))) + 1
}
