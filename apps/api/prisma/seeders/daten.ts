import { dayjs } from '@codeanker/helpers'

/** Alle Personen, Texte und Preise in den Seedern sind erfunden. */

/** Die nächste Veranstaltung beginnt in gut vier Monaten an einem Freitag und endet am Montag. */
export const beginn = dayjs().add(4, 'month').day(5).startOf('day')
export const ende = beginn.add(3, 'day')
export const veranstaltungsname = `Landeskindertreffen ${beginn.year()}`

export const vergangenerBeginn = beginn.subtract(1, 'year').day(5)
export const vergangenerName = `Landeskindertreffen ${vergangenerBeginn.year()}`

/** Spalten vom Typ Date kennen keine Zeitzone, deshalb Mitternacht UTC. */
export const alsDatum = (tag: dayjs.Dayjs) => new Date(tag.format('YYYY-MM-DD'))

/** EDV-Nummern aus der Liste der Gliederungen */
export const edv = {
  landesverband: '1200000',
  eckernfoerde: '1202000',
  nortorf: '1215005',
  preetz: '1213001',
  husum: '1206000',
}

export const testLogins = {
  admin: { email: 'admin@example.org', password: 'admin' },
  gliederung: { email: 'gliederung@example.org', password: 'gliederung' },
  // Teilnehmende melden sich mit einem Code an. In der Entwicklung steht er in der Ausgabe der API.
  teilnehmer: { email: 'teilnehmer@example.org' },
  // Aus der Crew, mit freigegebenen Reisekosten. Meldet sich auch mit einem Code an.
  crew: { email: 'crew@example.org' },
}
