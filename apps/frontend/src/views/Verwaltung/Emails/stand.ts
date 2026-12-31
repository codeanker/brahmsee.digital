import { mehrzahl } from '@/helpers/mehrzahl'
import type { StatusColors } from '@/helpers/getAnmeldungStatusColors'
import { dayjs } from '@codeanker/helpers'
import type { RundmailZeile } from './useEmails'

const staende: Record<RundmailZeile['stand'], { color: StatusColors; text: string }> = {
  ENTWURF: { color: 'muted', text: 'Entwurf' },
  GEPLANT: { color: 'warning', text: 'Geplant' },
  WIRD_GESENDET: { color: 'warning', text: 'Wird gesendet' },
  GESENDET: { color: 'secondary', text: 'Gesendet' },
  ZUGESTELLT: { color: 'secondary', text: 'Zugestellt' },
  FEHLER: { color: 'danger', text: '' },
}

export const standBadge = ({ stand, fehler }: Pick<RundmailZeile, 'stand' | 'fehler'>) =>
  stand === 'FEHLER' ? { ...staende.FEHLER, text: `${fehler} nicht zugestellt` } : staende[stand]

/** „Bestätigte Teilnehmende“ und wie viele Adressen das sind */
export const adressenText = (anzahl: number) => mehrzahl(anzahl, 'Adresse', 'Adressen')

/** Versendet wird nach deutscher Zeit, auch wenn der Rechner anders eingestellt ist */
export const zeitpunkt = (datum: Date, format = 'DD.MM.YYYY, HH:mm') => dayjs(datum).tz('Europe/Berlin').format(format)
