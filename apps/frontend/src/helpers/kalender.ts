import { dayjs } from '@codeanker/helpers'

type Termin = { id: string; name: string; description?: string | null; location: string; startingAt: Date; endingAt: Date }

const maskiert = (text: string) => text.replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, '\\n')
const zeitpunkt = (datum: Date) => dayjs(datum).utc().format('YYYYMMDD[T]HHmmss[Z]')

/** Zeilen dürfen im Kalenderformat höchstens 75 Byte lang sein, längere gehen eingerückt weiter */
function umbrechen(zeile: string) {
  const teile: string[] = []
  let teil = ''
  for (const zeichen of zeile) {
    if (new TextEncoder().encode(teil + zeichen).length > 74) {
      teile.push(teil)
      teil = ''
    }
    teil += zeichen
  }
  return [...teile, teil].join('\r\n ')
}

/** Programm als Kalenderdatei (iCalendar, RFC 5545) */
export function programmAlsKalender(titel: string, punkte: Termin[]): string {
  const erstellt = zeitpunkt(new Date())
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//brahmsee.digital//Programm//DE',
    `X-WR-CALNAME:${maskiert(titel)}`,
    ...punkte.flatMap(({ id, name, description, location, startingAt, endingAt }) => [
      'BEGIN:VEVENT',
      `UID:${id}@brahmsee.digital`,
      `DTSTAMP:${erstellt}`,
      `DTSTART:${zeitpunkt(startingAt)}`,
      `DTEND:${zeitpunkt(endingAt)}`,
      `SUMMARY:${maskiert(name)}`,
      `LOCATION:${maskiert(location)}`,
      ...(description ? [`DESCRIPTION:${maskiert(description)}`] : []),
      'END:VEVENT',
    ]),
    'END:VCALENDAR',
    '',
  ]
    .map(umbrechen)
    .join('\r\n')
}

/** Bietet einen Text als Datei zum Speichern an */
export function speichereDatei(name: string, inhalt: string, type: string) {
  const url = URL.createObjectURL(new Blob([inhalt], { type }))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  URL.revokeObjectURL(url)
}
