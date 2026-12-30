import type { Zahlweg } from '@codeanker/api'
import { dayjs } from '@codeanker/helpers'

import { alsTag } from '@/helpers/rollenzeitraum'

/** Felder, die jede Buchung hat, egal ob sie neu ist oder geprüft wird */
export type BuchungForm = {
  betreff: string
  betrag: number | null
  umsatzsteuer: number | 'keine'
  datum: Date
  postenId: string
  zahlweg: Zahlweg
}

/** Tage liegen als Mitternacht UTC vor, der Kalender arbeitet mit der Zeit im Browser */
const alsKalendertag = (datum: Date) => new Date(`${dayjs(datum).format('YYYY-MM-DD')}T12:00`)

export const leereBuchung = (vorgabe: Partial<BuchungForm> = {}): BuchungForm => ({
  betreff: '',
  betrag: null,
  umsatzsteuer: 'keine',
  postenId: '',
  zahlweg: 'BANK',
  ...vorgabe,
  datum: alsKalendertag(vorgabe.datum ?? new Date()),
})

export const alsEingabe = ({ betrag, umsatzsteuer, datum, ...form }: BuchungForm) => ({
  ...form,
  betrag: betrag ?? 0,
  umsatzsteuer: umsatzsteuer === 'keine' ? null : umsatzsteuer,
  datum: alsTag(datum)!,
})
