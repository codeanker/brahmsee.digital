import { type RuleFunction } from '@codeanker/validation'
import { type RequiredRulesParams } from '@codeanker/validation/rules'

/**
 * Wie breit ein Feld ab 768px höchstens wird, die Werte stehen in `breiten.scss`.
 * Datum, Zahl, Betrag und Auswahl setzen ihre Breite selbst, `voll` hebt sie auf.
 */
export type Feldbreite = 'datum' | 'zeitraum' | 'zahl' | 'betrag' | 'auswahl' | 'kurz' | 'lang' | 'voll'

export type BasicInputDefaultProps<TModelValue> = {
  id?: string
  label?: string
  name?: string
  modelValue: TModelValue | undefined
  rules?: RuleFunction[]
  required?: RequiredRulesParams
  placeholder?: string
  disabled?: boolean
  breite?: Feldbreite
  /** Steht klein unter dem Feld */
  hinweis?: string
}
