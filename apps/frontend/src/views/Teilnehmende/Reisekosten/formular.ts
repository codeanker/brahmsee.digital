import { erstattung, rechneFahrt, satzAm, type RouterInput, type RouterOutput } from '@codeanker/api'

import { alsTag, mittags } from '@/helpers/rollenzeitraum'

export type Formular = RouterOutput['reisekosten']['eigene']
export type Abrechnung = Formular['abrechnungen'][number]
export type Halt = Abrechnung['fahrten'][number]['orte'][number]
export type Satz = Formular['saetze'][number]
type Eingabe = RouterInput['reisekosten']['speichern']['fahrten'][number]
type Datei = Omit<NonNullable<Abrechnung['fahrten'][number]['beleg']>, 'id'>

export type Autofahrt = {
  schluessel: string
  orte: Halt[]
  hinAm: Date | undefined
  hinZweck: string | null
  zurueck: boolean
  rueckAm: Date | undefined
  rueckZweck: string | null
  /** Vom Kartendienst, für eine Richtung */
  kmBerechnet: number | null
  /** Statt der Berechnung gilt, was die Person einträgt */
  eigeneKm: boolean
  km: number | null
  abweichung: string
  mitfahrende: string
}

export type Belegfahrt = {
  schluessel: string
  beleg: { id: string; datei: Datei } | null
  betrag: number | null
  tag: Date | undefined
  zweck: string | null
  von: string
  nach: string
}

const leererHalt = (): Halt => ({ text: '', ort: '', lat: null, lon: null })

export function neueAutofahrt(angaben: Partial<Autofahrt> = {}): Autofahrt {
  return {
    schluessel: crypto.randomUUID(),
    orte: [leererHalt(), leererHalt()],
    hinAm: undefined,
    hinZweck: null,
    zurueck: true,
    rueckAm: undefined,
    rueckZweck: null,
    kmBerechnet: null,
    eigeneKm: false,
    km: null,
    abweichung: '',
    mitfahrende: '',
    ...angaben,
  }
}

type Termin = Formular['vorlage']['termine'][number]

/** Ein Treffen ist an einem Tag, hin und zurück geht es am selben */
export function fahrtZumTermin({ start, ziel }: Formular['vorlage'], { name, datum }: Termin) {
  const am = mittags(datum)
  return neueAutofahrt({ orte: [{ ...start }, { ...ziel }], hinAm: am, hinZweck: name, rueckAm: am, rueckZweck: name })
}

/** Das leere Formular mit den Fahrten, die die Veranstaltungsleitung vorgesehen hat */
export function vorgeseheneFahrten(vorlage: Formular['vorlage']): Autofahrt[] {
  const { start, ziel, hinfahrtAm, rueckfahrtAm, termine } = vorlage
  if (hinfahrtAm === null && rueckfahrtAm === null && termine[0]) return [fahrtZumTermin(vorlage, termine[0])]
  // Nur zurück: die Fahrt beginnt dann am Veranstaltungsort
  const nurZurueck = hinfahrtAm === null && rueckfahrtAm !== null
  return [
    neueAutofahrt({
      orte: nurZurueck ? [{ ...ziel }, { ...start }] : [{ ...start }, { ...ziel }],
      hinAm: mittags(hinfahrtAm ?? rueckfahrtAm),
      zurueck: hinfahrtAm !== null && rueckfahrtAm !== null,
      rueckAm: nurZurueck ? undefined : mittags(rueckfahrtAm),
    }),
  ]
}

export const gespeicherteAutofahrten = ({ fahrten }: Abrechnung): Autofahrt[] =>
  fahrten.map((fahrt) =>
    neueAutofahrt({
      schluessel: fahrt.id,
      orte: fahrt.orte.map((ort) => ({ ...ort })),
      hinAm: mittags(fahrt.hinAm),
      hinZweck: fahrt.hinZweck,
      zurueck: fahrt.rueckAm !== null,
      rueckAm: mittags(fahrt.rueckAm),
      rueckZweck: fahrt.rueckZweck,
      kmBerechnet: fahrt.kmBerechnet,
      eigeneKm: fahrt.kmBerechnet !== null && fahrt.km !== fahrt.kmBerechnet,
      km: fahrt.km,
      abweichung: fahrt.abweichung ?? '',
      mitfahrende: fahrt.mitfahrende ?? '',
    })
  )

export const gespeicherteBelegfahrten = ({ fahrten }: Abrechnung): Belegfahrt[] =>
  fahrten.map(({ id, beleg, betrag, hinAm, hinZweck, orte }) => ({
    schluessel: id,
    beleg: beleg && { id: beleg.id, datei: beleg },
    betrag: betrag || null,
    tag: mittags(hinAm),
    zweck: hinZweck,
    von: orte[0]?.text ?? '',
    nach: orte.at(-1)?.text ?? '',
  }))

/** Kilometer für eine Richtung */
export const kilometer = ({ eigeneKm, kmBerechnet, km }: Autofahrt) => (eigeneKm ? km : (kmBerechnet ?? km))
export const richtungen = ({ hinAm, zurueck, rueckAm }: Autofahrt) => Number(!!hinAm) + Number(zurueck && !!rueckAm)

/** Der Satz am Tag der Fahrt. Vor der ersten Fassung gilt die erste, genau wie auf dem Server. */
export function satzFuer(saetze: readonly Satz[], tag: Date | undefined): Satz | undefined {
  return satzAm(saetze, alsTag(tag) ?? new Date()) ?? saetze.at(-1)
}

export function rechne(fahrt: Autofahrt, { saetze, material }: Pick<Formular, 'saetze' | 'material'>) {
  const satz = satzFuer(saetze, fahrt.hinAm ?? fahrt.rueckAm)
  const km = kilometer(fahrt)
  return satz && km ? rechneFahrt({ km, richtungen: richtungen(fahrt) }, satz, material) : []
}

/** Gleiche Stufen mehrerer Fahrten stehen in einer Zeile */
export function rechenweg(fahrten: readonly Autofahrt[], formular: Pick<Formular, 'saetze' | 'material'>) {
  const zeilen = new Map<number, { km: number; satz: number; betrag: number }>()
  for (const { km, satz, betrag } of fahrten.flatMap((fahrt) => rechne(fahrt, formular))) {
    const bisher = zeilen.get(satz)
    zeilen.set(satz, { satz, km: km + (bisher?.km ?? 0), betrag: betrag + (bisher?.betrag ?? 0) })
  }
  return Array.from(zeilen.values())
}

export const summe = (fahrten: readonly Autofahrt[], formular: Pick<Formular, 'saetze' | 'material'>) =>
  erstattung(rechenweg(fahrten, formular))

/** Anteile von Hin- und Rückfahrt. Bei einer Staffel über beide Richtungen gibt es keinen eigenen Betrag, dann ist es je die Hälfte. */
export function erstattungJeFahrt(fahrt: Autofahrt, formular: Pick<Formular, 'saetze' | 'material'>): [hin: number, rueck: number] {
  const gesamt = summe([fahrt], formular)
  const rueck = fahrt.zurueck ? Math.floor(gesamt / 2) : 0
  return [gesamt - rueck, rueck]
}

/** Ort aus einer getippten Adresse, z.B. „Fehmarn“ aus „Süderstraße 12, 23769 Fehmarn“ */
export const ortAus = (text: string) => /\b\d{5}\s+(.+)$/.exec(text.trim())?.[1] ?? text.trim().slice(0, 100)

export const alsAutoEingabe = (fahrt: Autofahrt): Eingabe => {
  const eigene = fahrt.eigeneKm || fahrt.kmBerechnet === null
  return {
    hinAm: alsTag(fahrt.hinAm),
    hinZweck: fahrt.hinZweck,
    rueckAm: fahrt.zurueck ? alsTag(fahrt.rueckAm) : null,
    rueckZweck: fahrt.zurueck ? fahrt.rueckZweck : null,
    orte: fahrt.orte,
    km: eigene ? fahrt.km : null,
    abweichung: fahrt.eigeneKm ? fahrt.abweichung : null,
    mitfahrende: fahrt.mitfahrende,
    betrag: null,
    belegId: null,
  }
}

export const alsBelegEingabe = ({ beleg, betrag, tag, zweck, von, nach }: Belegfahrt): Eingabe => ({
  hinAm: alsTag(tag),
  hinZweck: zweck,
  rueckAm: null,
  rueckZweck: null,
  orte: [von, nach].map((text) => ({ text, ort: text.trim().slice(0, 100), lat: null, lon: null })),
  km: null,
  abweichung: null,
  mitfahrende: null,
  betrag,
  belegId: beleg?.id ?? null,
})
