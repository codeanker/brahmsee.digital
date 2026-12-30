/** Teilt einen Text so auf, dass sich die gesuchten Wörter markieren lassen */
export function hervorheben(text: string, begriff: string): { text: string; markiert: boolean }[] {
  const woerter = begriff.split(/\s+/).filter((wort) => wort !== '')
  if (woerter.length === 0) return [{ text, markiert: false }]
  const muster = woerter.map((wort) => wort.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')
  // Mit Klammern im Muster stehen die Fundstellen an jeder zweiten Stelle
  return text
    .split(new RegExp(`(${muster})`, 'gi'))
    .map((teil, index) => ({ text: teil, markiert: index % 2 === 1 }))
    .filter((teil) => teil.text !== '')
}
