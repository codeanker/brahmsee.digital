/** Macht aus Eingaben wie „9“, „930“, „9.30“ oder „9:30“ eine Uhrzeit im Format HH:mm */
export function uhrzeitLesen(eingabe: string): string | undefined {
  const text = eingabe.trim()
  const teile = /^(\d{1,2})[:.](\d{2})$/.exec(text) ?? /^(\d{1,2})(\d{2})?$/.exec(text)
  if (teile === null) return undefined
  const stunde = Number(teile[1])
  const minute = Number(teile[2] ?? 0)
  if (stunde > 23 || minute > 59) return undefined
  return `${String(stunde).padStart(2, '0')}:${String(minute).padStart(2, '0')}`
}
