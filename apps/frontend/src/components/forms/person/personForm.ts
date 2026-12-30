import type { NahrungsmittelIntoleranz, RouterInput, RouterOutput } from '@codeanker/api'
import type { IAddress } from '@/components/BasicInputs/AddressFields.vue'
import type { IStammdaten } from '@/components/forms/anmeldung/Stammdaten.vue'
import type { IEssgewohnheiten } from './FormEssgewohnheitGeneral.vue'
import type { INotfallKontakte } from './FormNotfallkontakteGeneral.vue'

export type Person = RouterOutput['anmeldung']['detail']['person'] | RouterOutput['person']['get']

/** Angaben einer Person, die sich einzeln bearbeiten lassen */
export type PersonBereich = 'person' | 'kontakt' | 'notfall' | 'verpflegung'

export type PersonForm = {
  stammdaten: IStammdaten
  address: IAddress
  gliederung: { id: string; name: string } | null
  kontakt: { email: string; telefon: string }
  notfall: INotfallKontakte
  essen: IEssgewohnheiten
}

export function personToForm(person: Person): PersonForm {
  const hat = (art: NahrungsmittelIntoleranz) => person.nahrungsmittelIntoleranzen.includes(art)
  return {
    stammdaten: {
      firstname: person.firstname,
      lastname: person.lastname,
      birthday: person.birthday,
      gender: person.gender,
    },
    address: {
      street: person.address?.street ?? '',
      streetNumber: person.address?.streetNumber ?? '',
      zip: person.address?.zip ?? '',
      city: person.address?.city ?? '',
      country: person.address?.country ?? 'DE',
      position: { lat: person.address?.lat ?? 0, lon: person.address?.lon ?? 0 },
    },
    gliederung: person.gliederung && { id: person.gliederung.id, name: person.gliederung.name },
    kontakt: { email: person.email, telefon: person.telefon },
    notfall: {
      personen: person.notfallkontakte.map(({ firstname, lastname, telefon, istErziehungsberechtigt }) => ({
        firstname,
        lastname,
        telefon,
        istErziehungsberechtigt,
      })),
    },
    essen: {
      essgewohnheit: person.essgewohnheit,
      intoleranzen: { FRUCTOSE: hat('FRUCTOSE'), GLUTEN: hat('GLUTEN'), LAKTOSE: hat('LAKTOSE'), SCHWEIN: hat('SCHWEIN') },
      weitereIntoleranzen: [...person.weitereIntoleranzen],
    },
  }
}

/** Ob in der Adresse etwas steht, das Land allein zählt nicht */
export const hatAdresse = ({ street, streetNumber, zip, city }: IAddress) => !!(street || streetNumber || zip || city)

/** Nur die genannten Bereiche gehen an den Server, alles andere bleibt unberührt */
export function formToPatch(form: PersonForm, bereiche: readonly PersonBereich[]): RouterInput['person']['patch']['data'] {
  const { stammdaten, address, gliederung, kontakt, notfall, essen } = form
  const data: RouterInput['person']['patch']['data'] = {}
  if (bereiche.includes('person')) {
    const { birthday, gender, ...namen } = stammdaten
    Object.assign(data, namen, {
      birthday: birthday ?? undefined,
      gender: gender ?? undefined,
      address: hatAdresse(address) ? address : undefined,
      gliederungId: gliederung?.id,
    })
  }
  if (bereiche.includes('kontakt')) Object.assign(data, kontakt)
  if (bereiche.includes('notfall')) data.notfallkontaktPersonen = notfall.personen
  if (bereiche.includes('verpflegung')) {
    data.essgewohnheit = essen.essgewohnheit ?? undefined
    data.weitereIntoleranzen = essen.weitereIntoleranzen
    data.nahrungsmittelIntoleranzen = Object.entries(essen.intoleranzen)
      .filter(([, aktiv]) => aktiv)
      .map(([art]) => art as NahrungsmittelIntoleranz)
  }
  return data
}
