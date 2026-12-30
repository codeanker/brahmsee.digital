import type { Essgewohnheit, MahlzeitType, NahrungsmittelIntoleranz } from '@prisma/client'
import { dayjs } from '@codeanker/helpers'

export type Esser = {
  birthday: Date | null
  essgewohnheit: Essgewohnheit | null
  nahrungsmittelIntoleranzen: NahrungsmittelIntoleranz[]
  weitereIntoleranzen: string[]
}

/** Mengen für die Küche. Ohne Angabe zählt eine Person als omnivor. Das Alter gilt am ersten Tag. */
export function zaehle(personen: Esser[], beginn: Date) {
  const grenze = dayjs(beginn).subtract(16, 'year').toDate()
  const isst = (art: Essgewohnheit) => personen.filter((p) => (p.essgewohnheit ?? 'OMNIVOR') === art).length
  const ohne = (was: NahrungsmittelIntoleranz) =>
    personen.filter((p) => p.nahrungsmittelIntoleranzen.includes(was)).length
  return {
    personen: personen.length,
    unter16: personen.filter((p) => p.birthday !== null && p.birthday > grenze).length,
    omnivor: isst('OMNIVOR'),
    vegetarisch: isst('VEGETARISCH'),
    vegan: isst('VEGAN'),
    ohneSchwein: ohne('SCHWEIN'),
    ohneLaktose: ohne('LAKTOSE'),
    ohneGluten: ohne('GLUTEN'),
    ohneFructose: ohne('FRUCTOSE'),
    weitere: personen.filter((p) => p.weitereIntoleranzen.some((text) => text.trim() !== '')).length,
  }
}

export type Mengen = ReturnType<typeof zaehle>

/** Zählt freie Angaben. Groß- und Kleinschreibung spielt keine Rolle, angezeigt wird die erste Schreibweise. */
export function zaehleWeitere(personen: { weitereIntoleranzen: string[] }[]): { name: string; personen: number }[] {
  const angaben = new Map<string, { name: string; personen: number }>()
  for (const { weitereIntoleranzen } of personen) {
    const gezaehlt = new Set<string>()
    for (const name of weitereIntoleranzen.map((text) => text.trim())) {
      const schluessel = name.toLowerCase()
      if (schluessel === '' || gezaehlt.has(schluessel)) continue
      gezaehlt.add(schluessel)
      const eintrag = angaben.get(schluessel) ?? { name, personen: 0 }
      angaben.set(schluessel, { ...eintrag, personen: eintrag.personen + 1 })
    }
  }
  return [...angaben.values()].sort((a, b) => b.personen - a.personen || a.name.localeCompare(b.name, 'de'))
}

type Zuordnung = { type: MahlzeitType; datum: Date | null; schichtId: string | null }

/** Schicht bei einer Mahlzeit. Eine Angabe für den Tag geht der für alle Tage vor, auch wenn sie leer ist. */
export function schichtAm(zuordnungen: Zuordnung[], type: MahlzeitType, datum: Date | null): string | null {
  const fuer = zuordnungen.filter((zuordnung) => zuordnung.type === type)
  const amTag = datum && fuer.find((zuordnung) => zuordnung.datum?.getTime() === datum.getTime())
  return (amTag || fuer.find((zuordnung) => zuordnung.datum === null))?.schichtId ?? null
}
