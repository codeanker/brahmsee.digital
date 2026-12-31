import { dayjs } from '@codeanker/helpers'

type Zeitraum = { von: Date | null; bis: Date | null }

/** Zeitraum einer Rolle, z.B. „14.05. bis 17.05.2027“ */
export function rollenzeitraum({ von, bis }: Zeitraum, unbefristet = 'unbefristet') {
  const tag = (datum: Date, format = 'DD.MM.YYYY') => dayjs(datum).format(format)
  if (von && bis) return `${tag(von, dayjs(von).isSame(bis, 'year') ? 'DD.MM.' : undefined)} bis ${tag(bis)}`
  if (bis) return `bis ${tag(bis)}`
  return von ? `ab ${tag(von)}` : unbefristet
}

/** Der Server speichert ganze Tage. Gemeint ist der Tag, der im Kalender gewählt wurde. */
export const alsTag = (datum: Date | null | undefined) => (datum ? new Date(dayjs(datum).format('YYYY-MM-DD')) : null)

/** Gegenstück zu `alsTag` für Datumsfelder, mittags, damit die Zeitzone den Tag nicht verschiebt */
export const mittags = (tag: Date | null | undefined) => (tag ? new Date(`${tag.toISOString().slice(0, 10)}T12:00`) : undefined)
