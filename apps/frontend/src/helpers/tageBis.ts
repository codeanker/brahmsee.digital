import { dayjs } from '@codeanker/helpers'

/** Volle Tage von heute bis zum Datum, negativ, wenn es vorbei ist */
export const tageBis = (date: Date) => dayjs(date).startOf('day').diff(dayjs().startOf('day'), 'day')
