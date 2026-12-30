import type { ReisekostenArt } from '@prisma/client'

import { dayjs } from '@codeanker/helpers'

type Fahrt = {
  hinAm: Date | null
  rueckAm: Date | null
  km: number | null
  kmBerechnet: number | null
  abweichung: string | null
  mitfahrende: string | null
  betrag: number
  hatBeleg: boolean
}
type Andere = { name: string; tage: Date[]; mitfahrende: string[] }

export type Abgleich = {
  art: ReisekostenArt
  person: string
  freigegebenVon: string | null
  freigegebenAm: Date
  material: boolean
  transportiert: string | null
  vorOrt: { von: Date; bis: Date } | null
  eingereichtAm: Date | null
  abgabeBis: Date | null
  fahrten: Fahrt[]
  /** Abrechnungen der übrigen Crew für dieselbe Veranstaltung */
  andere: Andere[]
}

const tag = (datum: Date) => dayjs(datum).format('D. MMMM')
const nenne = (namen: string[]) => Array.from(new Set(namen)).join(', ')
const kommtVor = (name: string, text: string) => text.toLocaleLowerCase('de').includes(name.toLocaleLowerCase('de'))

/** Vergleicht eine Abrechnung mit den Regeln. Entscheiden muss der Mensch, der sie prüft. */
export function gleicheAb(abrechnung: Abgleich): { ok: boolean; titel: string; text: string }[] {
  const { art, fahrten, vorOrt, andere, person } = abrechnung
  const tage = fahrten.flatMap(({ hinAm, rueckAm }) => [hinAm, rueckAm]).filter((datum) => datum !== null)
  const ergebnis: { ok: boolean; titel: string; text: string }[] = []

  if (art === 'BAHN') {
    const ohne = fahrten.filter(({ hatBeleg }) => !hatBeleg).length
    ergebnis.push(
      ohne === 0
        ? { ok: true, titel: 'Beleg vorhanden', text: fahrten.length === 1 ? 'Vergleiche den Betrag mit dem Beleg.' : `${fahrten.length} Belege, vergleiche die Beträge.` }
        : { ok: false, titel: 'Beleg fehlt', text: `Zu ${ohne} von ${fahrten.length} Fahrten gibt es keinen Beleg.` }
    )
  } else {
    const von = abrechnung.freigegebenVon ? `Von ${abrechnung.freigegebenVon} am` : 'Am'
    ergebnis.push({
      ok: true,
      titel: abrechnung.material ? 'Freigegeben mit dem Satz für Material' : 'Freigegeben mit der Kilometerpauschale',
      text: `${von} ${tag(abrechnung.freigegebenAm)}${abrechnung.material && abrechnung.transportiert ? `, transportiert: ${abrechnung.transportiert}` : ''}`,
    })
    const vonHand = fahrten.filter(({ km, kmBerechnet }) => kmBerechnet === null || km !== kmBerechnet)
    const ohneKarte = vonHand.filter(({ kmBerechnet }) => kmBerechnet === null).length
    ergebnis.push(
      vonHand.length === 0
        ? { ok: true, titel: 'Kilometer stimmen mit der Berechnung überein', text: 'Nichts von Hand geändert' }
        : {
            ok: false,
            titel: ohneKarte > 0 ? 'Kilometer von Hand eingetragen' : 'Kilometer weichen von der Berechnung ab',
            text: vonHand
              .map(({ km, kmBerechnet, abweichung }) =>
                kmBerechnet === null
                  ? `${km} km, ohne Berechnung`
                  : `${km} statt ${kmBerechnet} km${abweichung ? `: ${abweichung}` : ''}`
              )
              .join('; '),
          }
    )
  }

  // Ein Tag vorher oder nachher gehört noch dazu, z.B. bei einer Abreise nach Mitternacht
  const spielraum = 24 * 60 * 60 * 1000
  const ausserhalb =
    vorOrt === null ? tage : tage.filter((datum) => datum.getTime() < vorOrt.von.getTime() - spielraum || datum.getTime() > vorOrt.bis.getTime() + spielraum)
  ergebnis.push(
    vorOrt === null
      ? { ok: false, titel: 'In der Crew ohne Zeitraum', text: 'Für die Person steht nicht fest, wann sie vor Ort war.' }
      : ausserhalb.length === 0
        ? { ok: true, titel: 'In der Crew gemeldet', text: `Vor Ort vom ${tag(vorOrt.von)} bis ${tag(vorOrt.bis)}, passt zu allen Fahrten` }
        : {
            ok: false,
            titel: 'Fahrt außerhalb der gemeldeten Zeit',
            text: `Vor Ort vom ${tag(vorOrt.von)} bis ${tag(vorOrt.bis)}, gefahren am ${nenne(ausserhalb.map(tag))}`,
          }
  )

  const { eingereichtAm, abgabeBis } = abrechnung
  if (eingereichtAm) {
    const puenktlich = abgabeBis === null || dayjs(eingereichtAm).startOf('day') <= dayjs(abgabeBis).startOf('day')
    ergebnis.push({
      ok: puenktlich,
      titel: puenktlich ? 'Rechtzeitig eingereicht' : 'Nach der Frist eingereicht',
      text: `Eingereicht am ${tag(eingereichtAm)}${abgabeBis ? `, Frist ist der ${tag(abgabeBis)}` : ', ohne Frist'}`,
    })
  }

  if (art === 'AUTO') {
    const mitfahrende = nenne(fahrten.flatMap(({ mitfahrende }) => mitfahrende ?? []))
    const gleicherTag = (tageAndere: Date[]) => tageAndere.some((a) => tage.some((b) => a.getTime() === b.getTime()))
    const doppelt = andere.filter(
      (eintrag) =>
        gleicherTag(eintrag.tage) &&
        (kommtVor(eintrag.name, mitfahrende) || eintrag.mitfahrende.some((text) => kommtVor(person, text)))
    )
    ergebnis.push(
      doppelt.length > 0
        ? {
            ok: false,
            titel: 'Fahrt vielleicht doppelt abgerechnet',
            text: `${nenne(doppelt.map(({ name }) => name))} rechnet am selben Tag eigene Kilometer ab, beide saßen laut Angabe in einem Auto.`,
          }
        : {
            ok: true,
            titel: 'Keine doppelte Abrechnung',
            text: mitfahrende ? `Mitgefahren: ${mitfahrende}. Dazu liegt keine eigene Abrechnung vor.` : 'Niemand ist mitgefahren.',
          }
    )
  }
  return ergebnis
}
