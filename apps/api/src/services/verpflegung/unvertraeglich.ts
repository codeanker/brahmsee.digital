import type { Essgewohnheit, NahrungsmittelIntoleranz } from '@prisma/client'

/** `WEITERE` steht für alles, was als Text angegeben ist */
export type Unvertraeglichkeit = NahrungsmittelIntoleranz | 'WEITERE'
export const unvertraeglichkeiten: Unvertraeglichkeit[] = ['SCHWEIN', 'LAKTOSE', 'GLUTEN', 'FRUCTOSE', 'WEITERE']

/** Essensort im Filter, wenn die Gliederung noch keinen hat */
export const OHNE_ESSENSORT = 'keiner'

export type UnvertraeglichFilter = {
  art?: Unvertraeglichkeit
  /** ID der Mahlzeit, bei der die Person isst */
  mahlzeit?: string
  gliederung: string[]
  ernaehrung: string[]
  essensort: string[]
  suche: string
}

type Betroffen = {
  name: string
  gruppeId: string
  essensortId: string | null
  essgewohnheit: Essgewohnheit
  arten: NahrungsmittelIntoleranz[]
  weitere: string[]
  mahlzeitIds: string[]
}

/** Liest den Filter aus der Adresse. Seite, Ausdruck und Excel-Datei zeigen damit dieselben Personen. */
export function leseUnvertraeglichFilter(query: Record<string, unknown>): UnvertraeglichFilter {
  const text = (name: string) => (typeof query[name] === 'string' ? query[name] : '')
  const liste = (name: string) => text(name).split(',').filter(Boolean)
  return {
    art: unvertraeglichkeiten.find((art) => art === text('art')),
    mahlzeit: text('mahlzeit') || undefined,
    gliederung: liste('gliederung'),
    ernaehrung: liste('ernaehrung'),
    essensort: liste('essensort'),
    suche: text('suche'),
  }
}

const passt = (auswahl: string[], wert: string) => auswahl.length === 0 || auswahl.includes(wert)

export const hatUnvertraeglichkeit = ({ arten, weitere }: Pick<Betroffen, 'arten' | 'weitere'>, art: Unvertraeglichkeit) =>
  art === 'WEITERE' ? weitere.length > 0 : arten.includes(art)

export const filtereUnvertraeglich = <T extends Betroffen>(personen: T[], filter: UnvertraeglichFilter): T[] =>
  personen.filter(
    (person) =>
      (filter.art === undefined || hatUnvertraeglichkeit(person, filter.art)) &&
      (filter.mahlzeit === undefined || person.mahlzeitIds.includes(filter.mahlzeit)) &&
      passt(filter.gliederung, person.gruppeId) &&
      passt(filter.ernaehrung, person.essgewohnheit) &&
      passt(filter.essensort, person.essensortId ?? OHNE_ESSENSORT) &&
      person.name.toLocaleLowerCase('de').includes(filter.suche.trim().toLocaleLowerCase('de'))
  )
