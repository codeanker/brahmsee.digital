import { dayjs } from '@codeanker/helpers'

/** Zeitraum in Worten, z.B. „14. bis 17. Mai 2027“ */
export function formatZeitraum(beginn: Date, ende: Date): string {
  const [von, bis] = [dayjs(beginn), dayjs(ende)]
  if (von.isSame(bis, 'day')) return von.format('D. MMMM YYYY')
  const gleicherMonat = von.isSame(bis, 'month')
  const vonFormat = gleicherMonat ? 'D.' : von.isSame(bis, 'year') ? 'D. MMMM' : 'D. MMMM YYYY'
  return `${von.format(vonFormat)} bis ${bis.format('D. MMMM YYYY')}`
}
