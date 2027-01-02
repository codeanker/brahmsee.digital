import type { MahlzeitType, RouterInput, RouterOutput } from '@codeanker/api'
import { dayjs } from '@codeanker/helpers'

import { htmlToText } from '@/helpers/htmlToText'

type Veranstaltung = RouterOutput['veranstaltung']['verwaltungGet']
type Data = RouterInput['veranstaltung']['verwaltungCreate']['data']

export const mahlzeitTypen: { type: MahlzeitType; name: string }[] = [
  { type: 'FRUEHSTUECK', name: 'Frühstück' },
  { type: 'MITTAGESSEN', name: 'Mittagessen' },
  { type: 'ABENDESSEN', name: 'Abendessen' },
]

/** Felder, die noch leer sein dürfen, solange das Formular offen ist */
type Offen = 'beginn' | 'ende' | 'aufbauBeginn' | 'ortId' | 'meldebeginn' | 'meldeschluss' | 'maxTeilnehmende' | 'teilnahmegebuehr'

export type VeranstaltungForm = Required<Omit<Data, Offen | 'entwurf' | 'hostnameId'>> &
  Partial<Omit<Pick<Data, Offen | 'hostnameId'>, 'teilnahmegebuehr'>> & { teilnahmegebuehr?: number | null }

export function emptyVeranstaltung(): VeranstaltungForm {
  return {
    name: '',
    art: 'KINDER_FAMILIEN',
    fotoAbfragen: false,
    seitenstil: null,
    farbwelt: null,
    zeichnung: null,
    beschreibung: '',
    datenschutz: '',
    teilnahmeBedingungen: '',
    teilnahmeBedingungenPublic: '',
    zielgruppe: '',
  }
}

export function toVeranstaltungForm(v: Veranstaltung): VeranstaltungForm {
  return {
    name: v.name,
    art: v.art,
    fotoAbfragen: v.fotoAbfragen,
    seitenstil: v.seitenstil,
    farbwelt: v.farbwelt,
    zeichnung: v.zeichnung,
    zielgruppe: htmlToText(v.zielgruppe),
    beginn: v.beginn,
    ende: v.ende,
    aufbauBeginn: v.aufbauBeginn,
    ortId: v.ort?.id,
    beschreibung: v.beschreibung ?? '',
    meldebeginn: v.meldebeginn,
    meldeschluss: v.meldeschluss,
    maxTeilnehmende: v.maxTeilnehmende,
    teilnahmegebuehr: v.teilnahmegebuehr,
    hostnameId: v.hostname?.id,
    datenschutz: v.datenschutz ?? '',
    teilnahmeBedingungen: v.teilnahmeBedingungen ?? '',
    teilnahmeBedingungenPublic: v.teilnahmeBedingungenPublic ?? '',
  }
}

/** Der Kalender liefert eine Uhrzeit mit. Gespeichert wird der Tag, den man gesehen hat. */
export const toTag = (date: Date) => new Date(dayjs(date).format('YYYY-MM-DD'))

/** Nach der Prüfung des Formulars sind alle Pflichtfelder gefüllt */
export function toVeranstaltungData(form: VeranstaltungForm): Data {
  return form as Data
}
