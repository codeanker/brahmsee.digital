import { useSessionStorage } from '@vueuse/core'

import { hatAdresse, personToForm, type Person, type PersonForm } from '@/components/forms/person/personForm'
import type { OeffentlicheAusschreibung } from '@/composables/useOeffentlicheAusschreibung'
import type { Zeitraum } from '@/composables/useZeitraum'
import { naechteVon, vorbelegteMahlzeiten, type CustomField, type TKontaktSchema } from '@codeanker/api'

export type Schritt = 'person' | 'zeitraum' | 'verpflegung' | 'kontakte' | 'einsatz' | 'pruefen'

/** Alles, was zwischen dem ersten Schritt und dem Abschicken eingegeben wird */
export type Entwurf = Omit<PersonForm, 'gliederung'> & {
  /** Gesetzt, wenn jemand aus dem Profil angemeldet wird */
  personId?: string
  bemerkung: string
  antworten: Record<string, string | string[] | number | boolean | undefined>
  /** Größe des T-Shirts oder die Antwort, dass es keins sein soll */
  tshirt?: string
  /** Nur bei der Crew */
  zeitraum?: Zeitraum
  ankunft: string
  unterkunftWunsch: string
  mahlzeitenIds: string[]
  /** Weiter als bis hier springt niemand, die Schritte davor sind ausgefüllt */
  erreicht: number
}

export const neuerKontakt = (): TKontaktSchema => ({
  firstname: '',
  lastname: '',
  telefon: '',
  istErziehungsberechtigt: false,
})

export function leererEntwurf(): Entwurf {
  return {
    stammdaten: { firstname: '', lastname: '', birthday: null, gender: null },
    address: { street: '', streetNumber: '', zip: '', city: '', country: 'DE' },
    kontakt: { email: '', telefon: '' },
    notfall: { personen: [neuerKontakt()] },
    essen: {
      essgewohnheit: null,
      intoleranzen: { FRUCTOSE: false, GLUTEN: false, LAKTOSE: false, SCHWEIN: false },
      weitereIntoleranzen: [],
    },
    bemerkung: '',
    antworten: {},
    ankunft: '',
    unterkunftWunsch: '',
    mahlzeitenIds: [],
    erreicht: 1,
  }
}

/** Vorschlag für die Crew: die ganze Veranstaltung ohne den Aufbau */
export function vorgeschlagenerZeitraum({ veranstaltung: { beginn, ende }, mahlzeiten }: OeffentlicheAusschreibung) {
  const zeitraum = { anreise: beginn, abreise: ende, naechte: naechteVon(beginn, ende) }
  return { zeitraum, mahlzeitenIds: vorbelegteMahlzeiten(mahlzeiten, zeitraum) }
}

/** Ein Schalter, den niemand angefasst hat, steht auf „Nein“ */
export function antwortAuf({ id, type }: CustomField, antworten: Entwurf['antworten']) {
  return antworten[id] ?? (type === 'BASIC_SWITCH' || type === 'BASIC_CHECKBOX' ? false : undefined)
}

/** Beim nächsten Kind bleiben Nachname, Adresse und Kontakte der Familie stehen */
function entwurfFuerWeiteresKind({ stammdaten, address, kontakt, notfall }: Entwurf): Entwurf {
  const leer = leererEntwurf()
  return { ...leer, stammdaten: { ...leer.stammdaten, lastname: stammdaten.lastname }, address, kontakt, notfall }
}

export function entwurfAusPerson(person: Person): Entwurf {
  const { gliederung: _gliederung, ...form } = personToForm(person)
  const leer = leererEntwurf()
  return {
    ...leer,
    ...form,
    address: hatAdresse(form.address) ? form.address : leer.address,
    notfall: form.notfall.personen.length > 0 ? form.notfall : leer.notfall,
    personId: person.id,
  }
}

/** Neue Person einer Familie mit Konto: Adresse und Kontakt kommen von der eigenen Person, die auch im Notfall gilt */
export function entwurfAusFamilie(selbst: Person): Entwurf {
  const { firstname, lastname, telefon } = selbst
  const { personId: _personId, ...eigene } = entwurfAusPerson(selbst)
  return {
    ...entwurfFuerWeiteresKind(eigene),
    notfall: { personen: [{ firstname, lastname, telefon, istErziehungsberechtigt: true }] },
  }
}

/**
 * Zwischenstand je Ausschreibung. Er überlebt ein Neuladen, endet aber mit dem Tab: Die Angaben über Kinder sollen
 * nicht auf einem gemeinsam genutzten Gerät liegen bleiben.
 */
const schluessel = (ausschreibungId: string) => `anmeldung-${ausschreibungId}`

/** Schreibt direkt, weil die Seite mit dem Formular nach dem Abschicken schon verlassen ist */
export function bereiteWeiteresKindVor(ausschreibungId: string, entwurf: Entwurf) {
  sessionStorage.setItem(schluessel(ausschreibungId), JSON.stringify(entwurfFuerWeiteresKind(entwurf)))
}

export function useEntwurf(ausschreibungId: string) {
  return useSessionStorage<Entwurf>(schluessel(ausschreibungId), leererEntwurf, {
    serializer: {
      write: JSON.stringify,
      read(text) {
        // Ein Zwischenstand von vor einer Aktualisierung kennt neuere Angaben noch nicht
        const entwurf: Entwurf = { ...leererEntwurf(), ...(JSON.parse(text) as Entwurf) }
        const { stammdaten, zeitraum } = entwurf
        return {
          ...entwurf,
          stammdaten: { ...stammdaten, birthday: stammdaten.birthday && new Date(stammdaten.birthday) },
          zeitraum: zeitraum && {
            anreise: new Date(zeitraum.anreise),
            abreise: new Date(zeitraum.abreise),
            naechte: zeitraum.naechte.map((nacht) => new Date(nacht)),
          },
        }
      },
    },
  })
}
