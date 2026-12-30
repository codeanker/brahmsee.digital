import { dayjs } from './dayjs.js'

export type StornoRegeln = {
  stornoEinheit: 'PROZENT' | 'BETRAG'
  /** Prozent oder Cent. Es gilt die Stufe mit den meisten Tagen, die noch erreicht ist. */
  stornoStufen: { tage: number; wert: number }[]
  /** Gilt, wenn keine Stufe mehr erreicht ist */
  stornoNachBeginn: number
}

/** Ganze Kalendertage bis zum Bezugstag, negativ danach */
export function tageVorher(bezug: Date, abgemeldetAm: Date): number {
  return dayjs(bezug).startOf('day').diff(dayjs(abgemeldetAm).startOf('day'), 'day')
}

/** Prozent oder Cent, die bei einer Abmeldung so viele Tage vorher anfallen */
export function stornoWert({ stornoStufen, stornoNachBeginn }: StornoRegeln, tage: number): number {
  const erreicht = stornoStufen.filter((stufe) => stufe.tage <= tage).sort((a, b) => b.tage - a.tage)
  return erreicht[0]?.wert ?? stornoNachBeginn
}

/** Betrag in Cent, höchstens der Beitrag */
export function stornoBetrag(beitragInCent: number, einheit: StornoRegeln['stornoEinheit'], wert: number): number {
  const betrag = einheit === 'PROZENT' ? Math.round((beitragInCent * wert) / 100) : wert
  return Math.min(betrag, beitragInCent)
}
