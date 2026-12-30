import { dayjs } from '@codeanker/helpers'

/** Zeitpunkt in Kurzform: „Heute, 11:32“, „Gestern, 09:10“ oder „3. Februar, 14:05“ */
export function wann(date: Date): string {
  const tage = dayjs().startOf('day').diff(dayjs(date).startOf('day'), 'day')
  if (tage === 0) return `Heute, ${dayjs(date).format('HH:mm')}`
  return tage === 1 ? `Gestern, ${dayjs(date).format('HH:mm')}` : dayjs(date).format('D. MMMM, HH:mm')
}
