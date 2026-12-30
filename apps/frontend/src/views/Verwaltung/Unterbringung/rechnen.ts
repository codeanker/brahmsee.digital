import { mehrzahl } from '@/helpers/mehrzahl'
import type { RouterOutput } from '@codeanker/api'

export type Plan = RouterOutput['unterbringung']['get']
export type Unterkunft = Plan['unterkuenfte'][number]
export type Raum = Unterkunft['raeume'][number]
export type Gruppe = Plan['gruppen'][number]
export type Zahlen = { weiblich: number; maennlich: number; divers: number }
export type Art = keyof Zahlen

export const arten: { art: Art; name: string; kurz: string }[] = [
  { art: 'weiblich', name: 'weiblich', kurz: 'weibl.' },
  { art: 'maennlich', name: 'männlich', kurz: 'männl.' },
  { art: 'divers', name: 'divers', kurz: 'divers' },
]

export const niemand: Zahlen = { weiblich: 0, maennlich: 0, divers: 0 }
export const personen = ({ weiblich, maennlich, divers }: Zahlen) => weiblich + maennlich + divers
export const addiere = (liste: Zahlen[]): Zahlen => ({
  weiblich: liste.reduce((summe, zahlen) => summe + zahlen.weiblich, 0),
  maennlich: liste.reduce((summe, zahlen) => summe + zahlen.maennlich, 0),
  divers: liste.reduce((summe, zahlen) => summe + zahlen.divers, 0),
})
const addierePersonen = (liste: Zahlen[]) => personen(addiere(liste))

/** „10 weiblich, 8 männlich“, ohne Arten, die nicht vorkommen */
export const zahlenText = (zahlen: Zahlen, kurz = false) =>
  arten
    .filter(({ art }) => zahlen[art] > 0)
    .map((art) => `${zahlen[art.art]} ${kurz ? art.kurz : art.name}`)
    .join(', ')

export const aufzaehlung = (namen: string[]) =>
  namen.length < 2 ? namen.join('') : `${namen.slice(0, -1).join(', ')} und ${namen.at(-1)}`

type Platz = Pick<Raum, 'plaetze' | 'reserviertFuer' | 'belegungen'>

export const belegt = ({ belegungen }: Pick<Raum, 'belegungen'>) => addierePersonen(belegungen)
export const zuViel = (raum: Platz) => Math.max(0, belegt(raum) - raum.plaetze)
/** Reservierte Räume haben keine freien Plätze */
export const frei = (raum: Platz) => (raum.reserviertFuer ? 0 : Math.max(0, raum.plaetze - belegt(raum)))

export type Stand = 'frei' | 'teilweise' | 'voll' | 'zuViele' | 'reserviert'
export function stand(raum: Platz): Stand {
  if (zuViel(raum) > 0) return 'zuViele'
  if (raum.reserviertFuer) return 'reserviert'
  if (belegt(raum) === 0) return 'frei'
  return frei(raum) === 0 ? 'voll' : 'teilweise'
}

const addiereRaeume = (raeume: Raum[], wert: (raum: Raum) => number) => raeume.reduce((summe, raum) => summe + wert(raum), 0)

export const summen = ({ raeume }: Pick<Unterkunft, 'raeume'>) => ({
  plaetze: addiereRaeume(raeume, ({ plaetze }) => plaetze),
  belegt: addiereRaeume(raeume, belegt),
  frei: addiereRaeume(raeume, frei),
  zuViel: addiereRaeume(raeume, zuViel),
  reserviert: addiereRaeume(raeume, ({ reserviertFuer, plaetze }) => (reserviertFuer ? plaetze : 0)),
})

const alleRaeume = ({ unterkuenfte }: Plan) => unterkuenfte.flatMap(({ raeume }) => raeume)

/** Wie viele Personen der Gruppe schon einen Platz haben */
export const verteilt = (plan: Plan, gruppeId: string) =>
  addiere(alleRaeume(plan).flatMap(({ belegungen }) => belegungen.filter((b) => b.unterveranstaltungId === gruppeId)))

/** Wer aus der Gruppe noch keinen Platz hat */
export function offen(plan: Plan, gruppe: Gruppe): Zahlen {
  const schon = verteilt(plan, gruppe.id)
  return {
    weiblich: Math.max(0, gruppe.weiblich - schon.weiblich),
    maennlich: Math.max(0, gruppe.maennlich - schon.maennlich),
    divers: Math.max(0, gruppe.divers - schon.divers),
  }
}

export const nochZuVerteilen = (plan: Plan) =>
  plan.gruppen.map((gruppe) => ({ ...gruppe, offen: offen(plan, gruppe) })).filter((gruppe) => personen(gruppe.offen) > 0)

export function kennzahlen(plan: Plan) {
  return {
    ...summen({ raeume: alleRaeume(plan) }),
    offen: addierePersonen(nochZuVerteilen(plan).map((gruppe) => gruppe.offen)),
    personen: addierePersonen(plan.gruppen),
    gruppen: plan.gruppen.filter((gruppe) => personen(gruppe) > 0).length,
  }
}

/** Welche Gruppen in einer Unterkunft schlafen, `teil` heißt: einige sind anderswo */
export const gruppenIn = (plan: Plan, { raeume }: Pick<Unterkunft, 'raeume'>) =>
  plan.gruppen.flatMap(({ id, name }) => {
    const hier = addierePersonen(raeume.flatMap(({ belegungen }) => belegungen.filter((b) => b.unterveranstaltungId === id)))
    return hier === 0 ? [] : [{ id, name, anzahl: hier, teil: hier < personen(verteilt(plan, id)) }]
  })

type VorschlagRaum = { id: string; plaetze: number; vorhanden: Zahlen; gesperrt: boolean }

/**
 * Schlägt vor, wer in welchen Raum kommt. Getrennt nach Geschlecht füllt die größere Gruppe zuerst, und niemand kommt
 * zu einem anderen Geschlecht, solange es anders geht. Wer dann noch übrig ist, bekommt die restlichen Plätze.
 */
export function vorschlag(raeume: VorschlagRaum[], zahlen: Zahlen, getrennt: boolean): Record<string, Zahlen> {
  const plan = Object.fromEntries(raeume.map(({ id }) => [id, { ...niemand }]))
  const rest = { ...zahlen }

  const fuelle = (art: Art, darf: (stand: Zahlen) => boolean) => {
    for (const { id, plaetze, vorhanden, gesperrt } of raeume) {
      const jetzt = addiere([vorhanden, plan[id]!])
      const passend = Math.min(rest[art], plaetze - personen(jetzt))
      if (gesperrt || passend <= 0 || !darf(jetzt)) continue
      plan[id]![art] += passend
      rest[art] -= passend
    }
  }
  const reihenfolge = arten.map(({ art }) => art).sort((a, b) => zahlen[b] - zahlen[a])
  if (getrennt) for (const art of reihenfolge) fuelle(art, (jetzt) => personen(jetzt) === jetzt[art])
  for (const art of reihenfolge) fuelle(art, () => true)
  return plan
}

/** Teilt die Zahlen je Raum auf mehrere Gruppen auf, der Reihe nach */
export function aufteilen(gruppen: { id: string; offen: Zahlen }[], jeRaum: Record<string, Zahlen>) {
  const rest = gruppen.map((gruppe) => ({ id: gruppe.id, ...gruppe.offen }))
  return Object.entries(jeRaum).flatMap(([raumId, zahlen]) => {
    const uebrig = { ...zahlen }
    return rest.flatMap((gruppe) => {
      const anteil = { ...niemand }
      for (const { art } of arten) {
        anteil[art] = Math.min(gruppe[art], uebrig[art])
        gruppe[art] -= anteil[art]
        uebrig[art] -= anteil[art]
      }
      return personen(anteil) === 0 ? [] : [{ gruppeId: gruppe.id, raumId, ...anteil }]
    })
  })
}

export type Pruefung = { id: string; schwer: boolean; titel: string; text: string }

/** Überbelegte und gemischte Räume, dazu Gruppen, die mehr Plätze haben als Personen */
export function zuPruefen(plan: Plan): Pruefung[] {
  const raeume = plan.unterkuenfte.flatMap((unterkunft) =>
    unterkunft.raeume.flatMap((raum): Pruefung[] => {
      const eintrag = { id: raum.id, titel: `${unterkunft.name}, ${raum.name}` }
      const zahlen = addiere(raum.belegungen)
      if (zuViel(raum) > 0) {
        return [{ ...eintrag, schwer: true, text: `${belegt(raum)} Personen auf ${mehrzahl(raum.plaetze, 'Platz', 'Plätzen')}` }]
      }
      const gemischt = arten.filter(({ art }) => zahlen[art] > 0).length > 1
      return gemischt ? [{ ...eintrag, schwer: false, text: `Gemischt belegt: ${zahlenText(zahlen)}` }] : []
    })
  )
  const gruppen = plan.gruppen.flatMap((gruppe): Pruefung[] => {
    const plaetze = personen(verteilt(plan, gruppe.id))
    if (plaetze <= personen(gruppe)) return []
    const { id, name: titel } = gruppe
    return [{ id, titel, schwer: true, text: `Belegt ${plaetze} Plätze, bestätigt sind ${personen(gruppe)} Personen` }]
  })
  return [...gruppen, ...raeume].sort((a, b) => Number(b.schwer) - Number(a.schwer))
}

/** Fasst Namen zusammen: „Zimmer 1 bis 105“, Zelte genauer als „Zelt 7, 8 und 10“ oder „Zelt 3 bis 6“ */
export function raumnamen(namen: string[], jedeNummer: boolean): string {
  const zerlegt = namen.map((name) => /^(.*\s)(\S+)$/.exec(name))
  const vorn = zerlegt[0]?.[1]
  const [erster = ''] = namen
  const letzter = namen.at(-1)!
  if (vorn === undefined || zerlegt.some((teile) => teile?.[1] !== vorn)) return namen.length < 3 ? aufzaehlung(namen) : `${erster} bis ${letzter}`

  const nummern = zerlegt.map((teile) => teile![2]!)
  if (nummern.length < 3) return vorn + aufzaehlung(nummern)
  if (!jedeNummer || nummern.some((nummer) => !/^\d+$/.test(nummer))) return `${vorn}${nummern[0]} bis ${nummern.at(-1)}`

  const reihen: number[][] = []
  for (const nummer of nummern.map(Number)) {
    const reihe = reihen.at(-1)
    if (reihe?.at(-1) === nummer - 1) reihe.push(nummer)
    else reihen.push([nummer])
  }
  return vorn + aufzaehlung(reihen.flatMap((reihe) => (reihe.length > 2 ? [`${reihe[0]} bis ${reihe.at(-1)}`] : reihe.map(String))))
}

/** Gleiche Räume einer Unterkunft in einer Zeile, Zelte nach Typ */
export function raumgruppen({ raeume }: Pick<Unterkunft, 'raeume'>) {
  const gruppen = new Map<string, Raum[]>()
  for (const raum of raeume) {
    const schluessel = raum.zelt?.typ ?? raum.art
    gruppen.set(schluessel, [...(gruppen.get(schluessel) ?? []), raum])
  }
  return Array.from(gruppen, ([schluessel, liste]) => {
    const plaetze = liste.map((raum) => raum.plaetze)
    const [wenigste, meiste] = [Math.min(...plaetze), Math.max(...plaetze)]
    return {
      schluessel,
      art: liste[0]!.art,
      zelttyp: liste[0]!.zelt?.typ,
      namen: raumnamen(liste.map(({ name }) => name), liste[0]!.art === 'ZELT'),
      plaetze: wenigste === meiste ? String(meiste) : `${wenigste} bis ${meiste}`,
      gehoert: Array.from(new Set(liste.flatMap(({ zelt }) => (zelt ? [zelt.gehoert] : [])))).join(', '),
    }
  })
}
