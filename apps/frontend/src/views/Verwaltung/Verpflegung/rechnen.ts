import { mehrzahl } from '@/helpers/mehrzahl'
import { NahrungsmittelIntoleranzMapping, type RouterOutput, type Unvertraeglichkeit } from '@codeanker/api'
import { dayjs } from '@codeanker/helpers'
import type { RouteLocationRaw } from 'vue-router'

export type Verpflegung = RouterOutput['verpflegung']['get']
export type Gruppe = Verpflegung['gruppen'][number]
export type Mahlzeit = Verpflegung['mahlzeiten'][number]
export type Schicht = Verpflegung['schichten'][number]
export type Art = Mahlzeit['type']
export type Mengen = Gruppe['gesamt']
export type Betroffener = Verpflegung['betroffene'][number]
/** Liste der Personen zu einer Zahl, `undefined` ohne Recht auf die Namen */
export type OhneZiel = (art: Unvertraeglichkeit) => RouteLocationRaw | undefined

export const artNamen: Record<Art, string> = {
  FRUEHSTUECK: 'Frühstück',
  MITTAGESSEN: 'Mittagessen',
  ABENDESSEN: 'Abendessen',
}
export const arten = Object.keys(artNamen) as Art[]

export const ohneSpalten = [
  { feld: 'ohneSchwein', name: 'Ohne Schwein', art: 'SCHWEIN' },
  { feld: 'ohneLaktose', name: 'Ohne Laktose', art: 'LAKTOSE' },
  { feld: 'ohneGluten', name: 'Ohne Gluten', art: 'GLUTEN' },
  { feld: 'ohneFructose', name: 'Ohne Fructose', art: 'FRUCTOSE' },
  { feld: 'weitere', name: 'Weitere', art: 'WEITERE' },
] as const satisfies { feld: keyof Mengen; name: string; art: Unvertraeglichkeit }[]

/** Alles, was eine Person nicht verträgt, einzeln */
export const angabenVon = ({ arten, weitere }: Pick<Betroffener, 'arten' | 'weitere'>) => [
  ...arten.map((art) => NahrungsmittelIntoleranzMapping[art].human),
  ...weitere,
]

const felder: (keyof Mengen)[] = [
  'personen',
  'unter16',
  'omnivor',
  'vegetarisch',
  'vegan',
  'ohneSchwein',
  'ohneLaktose',
  'ohneGluten',
  'ohneFructose',
  'weitere',
]
export const summe = (liste: Mengen[]) =>
  Object.fromEntries(felder.map((feld) => [feld, liste.reduce((n, mengen) => n + mengen[feld], 0)])) as Mengen

export const gesamt = ({ gruppen }: Verpflegung) => summe(gruppen.map((gruppe) => gruppe.gesamt))
export const beiMahlzeit = ({ gruppen }: Verpflegung, mahlzeitId: string) =>
  summe(gruppen.map(({ jeMahlzeit }) => jeMahlzeit[mahlzeitId]!))

export const schichtText = ({ von, bis }: { von: string; bis: string }) => `${von} bis ${bis}`

export type Tag<T = Mahlzeit> = { wert: string; datum: Date; kurz: string; lang: string; mahlzeiten: T[] }

/** Tage mit Mahlzeiten. Dauert die Veranstaltung länger als eine Woche, reicht der Wochentag allein nicht. */
export function tage<T extends { date: Date }>(mahlzeiten: T[]): Tag<T>[] {
  const liste: Tag<T>[] = []
  for (const mahlzeit of mahlzeiten) {
    const datum = dayjs(mahlzeit.date)
    const wert = datum.format('YYYY-MM-DD')
    const tag = liste.find((tag) => tag.wert === wert)
    if (tag) tag.mahlzeiten.push(mahlzeit)
    else {
      liste.push({ wert, datum: mahlzeit.date, kurz: datum.format('dddd'), lang: datum.format('dddd, D. MMMM'), mahlzeiten: [mahlzeit] })
    }
  }
  if (new Set(liste.map(({ kurz }) => kurz)).size === liste.length) return liste
  return liste.map((tag) => ({ ...tag, kurz: dayjs(tag.datum).format('dd D.M.') }))
}

/** Wer bei einer Mahlzeit wo und wann isst, je Essensort und Schicht. Nicht Eingeteilte stehen am Ende. */
export function jeOrtUndSchicht({ orte, schichten, gruppen }: Verpflegung, mahlzeit: Mahlzeit) {
  const essen = gruppen.filter(({ jeMahlzeit }) => jeMahlzeit[mahlzeit.id]!.personen > 0)
  return [...orte, undefined]
    .map((ort) => ({
      ort,
      zeilen: [...schichten.filter(({ type }) => type === mahlzeit.type), undefined]
        .map((schicht) => {
          const hier = essen.filter(
            (gruppe) =>
              gruppe.essensortId === (ort?.id ?? null) &&
              gruppe.jeMahlzeit[mahlzeit.id]!.schichtId === (schicht?.id ?? null)
          )
          return { schicht, gruppen: hier, mengen: summe(hier.map(({ jeMahlzeit }) => jeMahlzeit[mahlzeit.id]!)) }
        })
        .filter(({ gruppen }) => gruppen.length > 0),
    }))
    .filter(({ zeilen }) => zeilen.length > 0)
}

/** Einteilung für alle Tage oder für einen. An einem Tag zählt, wer bei der Mahlzeit da ist. */
export function einteilung(gruppe: Gruppe, tag: Tag | undefined, art: Art): { personen: number; schichtId: string | null } {
  if (!tag) return { personen: gruppe.gesamt.personen, schichtId: gruppe.schichten[art] }
  const mahlzeit = tag.mahlzeiten.find(({ type }) => type === art)
  return mahlzeit ? gruppe.jeMahlzeit[mahlzeit.id]! : { personen: 0, schichtId: null }
}

/** Mahlzeiten, die geplant werden: an einem Tag die dieses Tages, sonst alle, die es irgendwann gibt */
export const geplanteArten = ({ mahlzeiten }: Verpflegung, tag?: Tag) =>
  arten.filter((art) => (tag?.mahlzeiten ?? mahlzeiten).some(({ type }) => type === art))

/** Mahlzeiten, bei denen eine Gliederung noch keine Schicht hat, obwohl es welche gibt */
export const fehlendeArten = (verpflegung: Verpflegung, gruppe: Gruppe, tag?: Tag) =>
  geplanteArten(verpflegung, tag).filter((art) => {
    const { personen, schichtId } = einteilung(gruppe, tag, art)
    return personen > 0 && schichtId === null && verpflegung.schichten.some(({ type }) => type === art)
  })

/** Tage, an denen die Gliederung anders eingeteilt ist als sonst */
export const abweichendeTage = (gruppe: Gruppe, alle: Tag[]) =>
  alle.filter(({ mahlzeiten }) =>
    mahlzeiten.some(({ id, type }) => gruppe.jeMahlzeit[id]!.schichtId !== gruppe.schichten[type])
  )

export const belegt = ({ gruppen }: Verpflegung, ortId: string, { id, type }: Schicht, tag?: Tag) =>
  gruppen
    .filter(({ essensortId }) => essensortId === ortId)
    .map((gruppe) => einteilung(gruppe, tag, type))
    .filter(({ schichtId }) => schichtId === id)
    .reduce((n, { personen }) => n + personen, 0)

/** Was über der Essensplanung auffallen soll: überfüllte Schichten und Gliederungen ohne Schicht oder Essensort */
export function hinweise(verpflegung: Verpflegung, tag?: Tag) {
  const { orte, schichten, gruppen, warnen } = verpflegung
  const geplant = geplanteArten(verpflegung, tag)
  const voll = warnen
    ? orte.flatMap((ort) =>
        schichten.filter(
          (schicht) => geplant.includes(schicht.type) && belegt(verpflegung, ort.id, schicht, tag) > ort.plaetze
        )
      ).length
    : 0
  const da = gruppen.filter((gruppe) => gruppe.gesamt.personen > 0)
  const mitPersonen = ({ name, gesamt }: Gruppe) => `${name} (${mehrzahl(gesamt.personen, 'Person', 'Personen')})`
  const texte = [
    ...(orte.length > 0
      ? da.filter(({ essensortId }) => essensortId === null).map((g) => `${mitPersonen(g)} hat noch keinen Essensort.`)
      : []),
    ...da.flatMap((gruppe) => {
      const fehlt = gruppe.essensortId === null ? [] : fehlendeArten(verpflegung, gruppe, tag)
      if (fehlt.length === 0) return []
      return [`${mitPersonen(gruppe)} hat noch keine Schicht beim ${fehlt.map((art) => artNamen[art]).join(' und ')}.`]
    }),
  ]
  return {
    voll: voll === 0 ? undefined : `${mehrzahl(voll, 'Schicht hat', 'Schichten haben')} mehr Personen als Plätze.`,
    // Bei vielen Gliederungen reicht die Zahl, in der Tabelle sind sie hervorgehoben
    offen: texte.length > 3 ? [`${texte.length} Gliederungen haben noch keinen Essensort oder keine Schicht.`] : texte,
  }
}
