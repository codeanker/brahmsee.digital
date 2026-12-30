import { dayjs } from '@codeanker/helpers'

/** Zeitraum in Worten, z.B. „14. bis 17. Mai 2027“, auf Wunsch ohne das Jahr am Ende */
export function formatZeitraum(beginn: Date, ende: Date, mitJahr = true): string {
  const [von, bis] = [dayjs(beginn), dayjs(ende)]
  const bisFormat = mitJahr ? 'D. MMMM YYYY' : 'D. MMMM'
  if (von.isSame(bis, 'day')) return von.format(bisFormat)
  const gleicherMonat = von.isSame(bis, 'month')
  const vonFormat = gleicherMonat ? 'D.' : von.isSame(bis, 'year') ? 'D. MMMM' : 'D. MMMM YYYY'
  return `${von.format(vonFormat)} bis ${bis.format(bisFormat)}`
}
