import { dayjs } from '@codeanker/helpers'

/** Zeitpunkt in Kurzform: „Heute, 11:32“, „Gestern, 09:10“ oder „3. Februar, 14:05“ */
export function wann(date: Date): string {
  const tage = dayjs().startOf('day').diff(dayjs(date).startOf('day'), 'day')
  if (tage === 0) return `Heute, ${dayjs(date).format('HH:mm')}`
  return tage === 1 ? `Gestern, ${dayjs(date).format('HH:mm')}` : dayjs(date).format('D. MMMM, HH:mm')
}

/** Tag in Worten: „heute“, „gestern“ oder „3. Februar“, in früheren Jahren mit Jahr */
function tagInWorten(date: Date): string {
  const tag = dayjs(date)
  const tage = dayjs().startOf('day').diff(tag.startOf('day'), 'day')
  if (tage === 0) return 'heute'
  if (tage === 1) return 'gestern'
  return tag.format(tag.isSame(dayjs(), 'year') ? 'D. MMMM' : 'D. MMMM YYYY')
}

/** „Heute“, „Gestern“ oder „3. Februar“ für eine Tabelle */
export function tagText(date: Date | null): string | undefined {
  const text = date ? tagInWorten(date) : undefined
  return text && text.charAt(0).toUpperCase() + text.slice(1)
}

export const seitText = (date: Date) => `seit ${tagInWorten(date)}`
