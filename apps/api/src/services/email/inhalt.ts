import type { AnmeldungStatus, Essgewohnheit, MailAnlass, NahrungsmittelIntoleranz } from '@prisma/client'

/**
 * Aufbau der E-Mails: das Dokument des Editors, die Platzhalter und die Auswahl der Personen. Die Datei hängt zur
 * Laufzeit von nichts ab, weil das Frontend sie mitbenutzt.
 */

export type MailMarke = { type: 'bold' | 'italic' } | { type: 'link'; attrs: { href: string } }

/** Knoten im Dokument von TipTap. Welche es geben darf, prüft `inhaltSchema`. */
export interface MailKnoten {
  type: string
  text?: string
  attrs?: Record<string, string | number | null>
  marks?: MailMarke[]
  content?: MailKnoten[]
}

export interface MailInhalt {
  type: 'doc'
  content: MailKnoten[]
}

export const platzhalter = {
  vorname: 'Vorname',
  kinder: 'Angemeldete Kinder',
  kinderVoll: 'Angemeldete Kinder mit Nachnamen',
  gliederung: 'Gliederung',
  veranstaltung: 'Veranstaltung',
  beginn: 'Beginn',
  ende: 'Ende',
  ort: 'Ort',
  meldeschluss: 'Meldeschluss',
  fotoFehlt: 'Kinder ohne Foto',
  begruendung: 'Begründung',
  storno: 'Storno',
  betreffDerAbrechnung: 'Betreff der Abrechnung',
  betrag: 'Betrag',
  auszahlung: 'Auszahlung',
  transportiert: 'Transportiert',
  satz: 'Satz',
  abgabeBis: 'Abgeben bis',
  nachricht: 'Nachricht',
  anlassDerFahrt: 'Anlass der Abrechnung',
  anzahl: 'Zahl der Anmeldungen',
  namen: 'Namen',
} as const

export type Platzhalter = keyof typeof platzhalter

/** In jeder E-Mail möglich */
const allgemein = ['vorname', 'gliederung', 'veranstaltung', 'beginn', 'ende', 'ort', 'meldeschluss'] as const

/** In selbst geschriebenen E-Mails und Vorlagen */
export const platzhalterRundmail: readonly Platzhalter[] = [
  'vorname',
  'kinder',
  'kinderVoll',
  'gliederung',
  'veranstaltung',
  'beginn',
  'ende',
  'ort',
  'meldeschluss',
  'fotoFehlt',
]

export const ziele = {
  TICKETS: 'Tickets',
  PROGRAMM: 'Programm',
  FOTO: 'Foto hochladen',
  FORMULAR: 'Formular für Reisekosten',
  ANMELDUNGEN: 'Anmeldungen in der Verwaltung',
  ADRESSE: 'Eigene Adresse',
} as const

export type Ziel = keyof typeof ziele

type Anlassangaben = {
  label: string
  text: string
  gehtAn: 'Eltern' | 'Crew' | 'Gliederung'
  platzhalter: readonly Platzhalter[]
  ziele: readonly Ziel[]
}

const anmeldung = [...allgemein, 'kinder', 'kinderVoll', 'fotoFehlt'] as const

export const anlaesse: Record<MailAnlass, Anlassangaben> = {
  ANMELDUNG_EINGEGANGEN: {
    label: 'Anmeldung eingegangen',
    text: 'Sofort nach dem Abschicken, mit Link zum Foto-Upload',
    gehtAn: 'Eltern',
    platzhalter: anmeldung,
    ziele: ['FOTO', 'TICKETS', 'ADRESSE'],
  },
  ANMELDUNG_BESTAETIGT: {
    label: 'Anmeldung bestätigt',
    text: 'Mit Ticket',
    gehtAn: 'Eltern',
    platzhalter: anmeldung,
    ziele: ['TICKETS', 'PROGRAMM', 'FOTO', 'ADRESSE'],
  },
  ANMELDUNG_ABGELEHNT: {
    label: 'Anmeldung abgelehnt',
    text: 'Mit Begründung, wenn eine eingetragen ist',
    gehtAn: 'Eltern',
    platzhalter: [...anmeldung, 'begruendung'],
    ziele: ['ADRESSE'],
  },
  ANMELDUNG_STORNIERT: {
    label: 'Anmeldung storniert',
    text: 'Mit Stornobetrag laut Regel',
    gehtAn: 'Eltern',
    platzhalter: [...anmeldung, 'storno'],
    ziele: ['TICKETS', 'ADRESSE'],
  },
  FOTO_FEHLT: {
    label: 'Foto fehlt',
    text: '14 und 7 Tage vor dem Meldeschluss',
    gehtAn: 'Eltern',
    platzhalter: anmeldung,
    ziele: ['FOTO', 'TICKETS', 'ADRESSE'],
  },
  REISEKOSTENFORMULAR: {
    label: 'Reisekostenformular',
    text: 'Sobald du das Formular einer Person sendest',
    gehtAn: 'Crew',
    platzhalter: [...allgemein, 'anlassDerFahrt', 'transportiert', 'satz', 'abgabeBis', 'nachricht'],
    ziele: ['FORMULAR', 'ADRESSE'],
  },
  REISEKOSTEN_FREIGEGEBEN: {
    label: 'Reisekosten freigegeben',
    text: 'Mit Betrag und Auszahlungsdatum',
    gehtAn: 'Crew',
    platzhalter: [...allgemein, 'betreffDerAbrechnung', 'betrag', 'auszahlung', 'nachricht'],
    ziele: ['ADRESSE'],
  },
  NEUE_ANMELDUNG: {
    label: 'Neue Anmeldung',
    text: 'Einmal am Tag gesammelt',
    gehtAn: 'Gliederung',
    platzhalter: [...allgemein, 'anzahl', 'namen'],
    ziele: ['ANMELDUNGEN', 'ADRESSE'],
  },
}

export const anlassReihenfolge = Object.keys(anlaesse) as MailAnlass[]

export const mailfarben = [
  { wert: '#15803d', name: 'Grün' },
  { wert: '#14532d', name: 'Dunkelgrün' },
  { wert: '#334a7d', name: 'Blau' },
  { wert: '#7c2d12', name: 'Rotbraun' },
  { wert: '#1c1f1d', name: 'Schwarz' },
] as const

/** Mitgelieferte Titelbilder, die Dateien liegen im Frontend unter `public/img/mail` */
export const titelbilder = [
  { wert: 'steg', name: 'Der Brahmsee' },
  { wert: 'abend', name: 'Abend am See' },
  { wert: 'tipi', name: 'Tipi' },
  { wert: 'zelt', name: 'Zelte' },
] as const

export type Gruppe = 'TEILNEHMENDE' | 'CREW' | 'GLIEDERUNGEN'

export interface Auswahl {
  gruppe: Gruppe
  /** Leer heißt alle */
  gliederungIds: string[]
  status: AnmeldungStatus
  fotoFehlt: boolean
  tshirtFehlt: boolean
  alterVon: number | null
  alterBis: number | null
  essgewohnheit: Essgewohnheit | null
  intoleranz: NahrungsmittelIntoleranz | null
  /** Einzeln gewählte Anmeldungen. Dann gelten Status und Bedingungen nicht. */
  anmeldungIds: string[]
}

export const leereAuswahl: Auswahl = {
  gruppe: 'TEILNEHMENDE',
  gliederungIds: [],
  status: 'BESTAETIGT',
  fotoFehlt: false,
  tshirtFehlt: false,
  alterVon: null,
  alterBis: null,
  essgewohnheit: null,
  intoleranz: null,
  anmeldungIds: [],
}

/** Die Verpflegung gehört zu den Gesundheitsangaben und braucht ein eigenes Recht */
export const fragtNachVerpflegung = ({ essgewohnheit, intoleranz }: Auswahl) =>
  essgewohnheit !== null || intoleranz !== null

const statusText: Record<AnmeldungStatus, string> = {
  OFFEN: 'offene',
  BESTAETIGT: 'bestätigte',
  STORNIERT: 'stornierte',
  ABGELEHNT: 'abgelehnte',
}

/** Auswahl in einem Satz, z.B. „Bestätigte Teilnehmende ohne Foto“ */
export function auswahlText(auswahl: Auswahl, gliederungen: readonly { id: string; name: string }[] = []) {
  const namen = auswahl.gliederungIds.map((id) => gliederungen.find((gliederung) => gliederung.id === id)?.name)
  const aus =
    namen.length === 0 ? '' : namen.length === 1 && namen[0] ? `, ${namen[0]}` : `, ${namen.length} Gliederungen`
  if (auswahl.gruppe === 'GLIEDERUNGEN') return `Ansprechpersonen der Gliederungen${aus}`
  if (auswahl.anmeldungIds.length > 0) {
    return auswahl.anmeldungIds.length === 1 ? 'Eine ausgewählte Person' : `${auswahl.anmeldungIds.length} ausgewählte Personen`
  }
  const wer = auswahl.gruppe === 'CREW' ? 'Crew' : 'Teilnehmende'
  const status = statusText[auswahl.status]
  const text = [
    auswahl.gruppe === 'CREW'
      ? auswahl.status === 'BESTAETIGT' ? wer : `${wer}, ${status} Anmeldungen`
      : `${status.charAt(0).toUpperCase()}${status.slice(1)} ${wer}`,
    auswahl.fotoFehlt && 'ohne Foto',
    auswahl.tshirtFehlt && 'ohne T-Shirt-Größe',
  ].filter(Boolean)
  const alter =
    auswahl.alterVon !== null && auswahl.alterBis !== null
      ? `, ${auswahl.alterVon} bis ${auswahl.alterBis} Jahre`
      : auswahl.alterVon !== null
        ? `, ab ${auswahl.alterVon} Jahren`
        : auswahl.alterBis !== null
          ? `, bis ${auswahl.alterBis} Jahre`
          : ''
  return `${text.join(' ')}${alter}${fragtNachVerpflegung(auswahl) ? ', Auswahl nach Verpflegung' : ''}${aus}`
}

/** „Mila“, „Mila und Jonte“, „Mila, Jonte und Ida“ */
export function aufzaehlung(namen: readonly string[]) {
  return namen.length < 2 ? (namen[0] ?? '') : `${namen.slice(0, -1).join(', ')} und ${namen.at(-1)}`
}

/** Vorname und Nachname, bei gleichem Nachnamen nur einmal: „Mila und Jonte Petersen“ */
export function vollerName(personen: readonly { firstname: string; lastname: string }[]) {
  const [erste] = personen
  return erste !== undefined && personen.every(({ lastname }) => lastname === erste.lastname)
    ? `${aufzaehlung(personen.map(({ firstname }) => firstname))} ${erste.lastname}`.trim()
    : aufzaehlung(personen.map(({ firstname, lastname }) => `${firstname} ${lastname}`))
}

const text = (wert: string): MailKnoten => ({ type: 'text', text: wert })

/** Zerlegt „Moin {vorname}“ in Text und Platzhalter */
export function zeile(vorlage: string): MailKnoten[] {
  return vorlage
    .split(/(\{\w+\})/)
    .filter((teil) => teil !== '')
    .map((teil) => {
      const name = /^\{(\w+)\}$/.exec(teil)?.[1]
      return name !== undefined && name in platzhalter ? { type: 'platzhalter', attrs: { name } } : text(teil)
    })
}

/** Kurzschreibweise für die mitgelieferten Texte */
export const baue = {
  titel: (vorlage: string): MailKnoten => ({ type: 'heading', attrs: { level: 2 }, content: zeile(vorlage) }),
  absatz: (vorlage: string): MailKnoten => ({ type: 'paragraph', content: zeile(vorlage) }),
  angaben: (zeilen: [string, string][]): MailKnoten => ({
    type: 'angaben',
    content: zeilen.map(([name, wert]) => ({
      type: 'angabe',
      content: [
        { type: 'angabeName', content: zeile(name) },
        { type: 'angabeWert', content: zeile(wert) },
      ],
    })),
  }),
  knopf: (text: string, ziel: Ziel): MailKnoten => ({ type: 'schaltflaeche', attrs: { text, ziel, adresse: '' } }),
  ticket: (): MailKnoten => ({ type: 'ticket' }),
  konto: (): MailKnoten => ({ type: 'kontohinweis' }),
  dokument: (...content: MailKnoten[]): MailInhalt => ({ type: 'doc', content }),
}
