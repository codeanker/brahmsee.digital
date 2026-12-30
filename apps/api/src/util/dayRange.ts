import { dayjs } from '@codeanker/helpers'

/** Zeitraum vom Beginn des ersten bis zum Ende des letzten Tages */
export function dayRange([from, to]: [Date, Date]) {
  return { gte: dayjs(from).startOf('day').toDate(), lte: dayjs(to).endOf('day').toDate() }
}
