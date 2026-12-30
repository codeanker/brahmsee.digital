import { antwortText } from '@codeanker/api'
import { dayjs } from '@codeanker/helpers'

import type { Crew } from './rechnen'

export type Feld = Crew['felder'][number]
type Antwort = {
  stand: 'vorhanden' | 'abgelaufen' | 'keine'
  text: string
  /** Einzelne Antworten, bei einer Mehrfachauswahl mehrere */
  werte: string[]
  sortierung: string
}

const gueltig = / gültig bis$/i
/** Ein Datum, bis zu dem etwas gilt, z.B. „JuLeiCa gültig bis“ */
export const istNachweis = ({ name, type }: Pick<Feld, 'name' | 'type'>) => type === 'BASIC_DATE' && gueltig.test(name)
export const kurzname = ({ name }: Pick<Feld, 'name'>) => name.replace(gueltig, '')
/** Führerscheinklassen für Anhänger enden auf E */
export const darfAnhaenger = ({ name }: Pick<Feld, 'name'>) => /führerschein|fahrerlaubnis/i.test(name)

/** Antwort für die Tabelle. Ein Nachweis muss bis zum Ende der Veranstaltung gelten. */
export function antwort(feld: Pick<Feld, 'name' | 'type'>, wert: unknown, ende: Date, heute = new Date()): Antwort {
  const text = antwortText(feld.type, wert)
  if (text === '' || /^kein/i.test(text)) return { stand: 'keine', text: '', werte: [], sortierung: '' }
  const sortierung = feld.type === 'BASIC_DATE' ? String(wert) : text
  if (!istNachweis(feld)) return { stand: 'vorhanden', text, werte: Array.isArray(wert) ? wert.map(String) : [text], sortierung }
  const bis = dayjs(String(wert))
  if (bis.isBefore(heute, 'day')) return { stand: 'abgelaufen', text: 'abgelaufen', werte: [], sortierung }
  if (bis.isBefore(ende, 'day')) return { stand: 'abgelaufen', text: `nur bis ${bis.format('DD.MM.YYYY')}`, werte: [], sortierung }
  return { stand: 'vorhanden', text: `gültig bis ${bis.format('MM/YYYY')}`, werte: [], sortierung }
}
