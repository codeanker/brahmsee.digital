import { dayjs } from '@codeanker/helpers'

const kurz = (tag: Date) => dayjs(tag).format('dd')
const danach = (tag: Date, tage = 1) => dayjs(tag).add(tage, 'day').toDate()

/** Eine Nacht zählt zu dem Tag, an dem sie beginnt */
export const nachtName = (nacht: Date) => `${kurz(nacht)} auf ${kurz(danach(nacht))}`
export const tagMonat = (tag: Date) => dayjs(tag).format('DD.MM.')
export const zeitraumName = (von: Date, bis: Date) => `${kurz(von)} bis ${kurz(bis)}`

export const zeitraumText = (von: Date, bis: Date) =>
  `${dayjs(von).format('dddd, D. MMMM')} bis ${dayjs(bis).format('dddd, D. MMMM')}`

/** Alle Tage von der ersten Nacht bis zum Morgen nach der letzten */
export const tageVon = (naechte: Date[]) => (naechte.length === 0 ? [] : [...naechte, danach(naechte.at(-1)!)])

export const istIn = (naechte: readonly Date[], nacht: Date) => naechte.some((n) => n.getTime() === nacht.getTime())
