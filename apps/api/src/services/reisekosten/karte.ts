import type { ReisekostenStrecke } from '@prisma/client'
import z from 'zod'

import config from '../../config.js'
import { logger } from '../../logger.js'

/** Adresse einer Fahrt. Ohne Koordinaten lässt sich keine Strecke berechnen. */
export const haltSchema = z.strictObject({
  text: z.string().trim().max(200),
  ort: z.string().trim().max(100),
  lat: z.number().min(-85).max(85).nullable(),
  lon: z.number().min(-180).max(180).nullable(),
})
export type Halt = z.infer<typeof haltSchema>
export type Punkt = [lat: number, lon: number]
export type Strecke = { km: number; minuten: number; verlauf: Punkt[] }

export const hatKartendienst = () => config.tomtom.apiKey !== ''

/** Fragt TomTom. Fällt der Dienst aus, geht es ohne ihn weiter, die Kilometer trägt dann die Person ein. */
async function frage(pfad: string, parameter: Record<string, string>) {
  if (!hatKartendienst()) return null
  const url = new URL(pfad, 'https://api.tomtom.com')
  for (const [name, wert] of Object.entries(parameter)) url.searchParams.set(name, wert)
  url.searchParams.set('key', config.tomtom.apiKey)
  try {
    const antwort = await fetch(url, { signal: AbortSignal.timeout(10_000) })
    if (antwort.ok) return antwort
    logger.warn('Der Kartendienst hat die Anfrage abgelehnt', { status: antwort.status })
  } catch (error) {
    logger.warn('Der Kartendienst antwortet nicht', { message: error instanceof Error ? error.message : 'unbekannt' })
  }
  return null
}

const adressenSchema = z.object({
  results: z.array(
    z.object({
      address: z.object({ freeformAddress: z.string(), municipality: z.string().optional() }),
      position: z.object({ lat: z.number(), lon: z.number() }),
    })
  ),
})

export async function sucheAdressen(text: string): Promise<Halt[]> {
  const antwort = await frage(`/search/2/search/${encodeURIComponent(text)}.json`, {
    typeahead: 'true',
    limit: '5',
    countrySet: 'DE,DK',
    language: 'de-DE',
    idxSet: 'PAD,Str,Geo',
    view: 'Unified',
  })
  const ergebnis = adressenSchema.safeParse(await antwort?.json())
  if (!ergebnis.success) return []
  return ergebnis.data.results.map(({ address, position }) => ({
    text: address.freeformAddress,
    ort: address.municipality ?? address.freeformAddress,
    ...position,
  }))
}

const streckeSchema = z.object({
  routes: z
    .array(
      z.object({
        summary: z.object({ lengthInMeters: z.number(), travelTimeInSeconds: z.number() }),
        legs: z.array(z.object({ points: z.array(z.object({ latitude: z.number(), longitude: z.number() })) })),
      })
    )
    .min(1),
})

/** Für eine Linie auf der Karte genügt ein Teil der Punkte */
export function duenneAus(punkte: readonly Punkt[], hoechstens = 300): Punkt[] {
  const schritt = Math.ceil(punkte.length / hoechstens)
  return punkte.filter((_, i) => i % schritt === 0 || i === punkte.length - 1)
}

// Vorschau und Speichern fragen dieselbe Strecke kurz hintereinander ab
const gemerkt = new Map<string, Strecke>()

/** Strecke in Fahrtrichtung über alle Halte, leer ohne Kartendienst oder Koordinaten */
export async function berechneStrecke(orte: readonly Halt[], strecke: ReisekostenStrecke): Promise<Strecke | null> {
  if (orte.length < 2 || orte.some(({ lat, lon }) => lat === null || lon === null)) return null
  const halte = orte.map(({ lat, lon }) => `${lat},${lon}`).join(':')
  const schluessel = `${strecke} ${halte}`
  const bekannt = gemerkt.get(schluessel)
  if (bekannt) return bekannt
  const antwort = await frage(`/routing/1/calculateRoute/${halte}/json`, {
    routeType: strecke === 'SCHNELLSTE' ? 'fastest' : 'shortest',
    // Die Erstattung soll nicht davon abhängen, wann jemand das Formular ausfüllt
    traffic: 'false',
    travelMode: 'car',
  })
  const ergebnis = streckeSchema.safeParse(await antwort?.json())
  if (!ergebnis.success) return null
  const { summary, legs } = ergebnis.data.routes[0]!
  const neu = {
    km: Math.round(summary.lengthInMeters / 1000),
    minuten: Math.round(summary.travelTimeInSeconds / 60),
    verlauf: duenneAus(legs.flatMap(({ points }) => points.map(({ latitude, longitude }): Punkt => [latitude, longitude]))),
  }
  if (gemerkt.size >= 500) gemerkt.delete(gemerkt.keys().next().value!)
  gemerkt.set(schluessel, neu)
  return neu
}

const breite = 800
const hoehe = 304
const rand = 40

/** Lage in Web-Mercator, die ganze Welt ist 1 breit */
const projiziere = ([lat, lon]: Punkt) => {
  const sin = Math.sin((lat * Math.PI) / 180)
  return { x: (lon + 180) / 360, y: 0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI) }
}

/** Ausschnitt, in den die ganze Strecke passt, und die Linie darin in Pixeln */
export function kartenausschnitt(verlauf: readonly Punkt[]) {
  const punkte = verlauf.map(projiziere)
  const xs = punkte.map(({ x }) => x)
  const ys = punkte.map(({ y }) => y)
  const [links, rechts, oben, unten] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
  // TomTom rechnet mit Kacheln von 512 px
  const passt = (zoom: number) =>
    (rechts - links) * 512 * 2 ** zoom <= breite - 2 * rand && (unten - oben) * 512 * 2 ** zoom <= hoehe - 2 * rand
  let zoom = 15
  while (zoom > 0 && !passt(zoom)) zoom--
  const welt = 512 * 2 ** zoom
  const mitte = { x: (links + rechts) / 2, y: (oben + unten) / 2 }
  return {
    zoom,
    lon: mitte.x * 360 - 180,
    lat: (Math.atan(Math.sinh(Math.PI * (1 - 2 * mitte.y))) * 180) / Math.PI,
    linie: punkte.map(({ x, y }) => [
      Math.round(((x - mitte.x) * welt + breite / 2) * 10) / 10,
      Math.round(((y - mitte.y) * welt + hoehe / 2) * 10) / 10,
    ]),
  }
}

/** Kartenbild mit der Linie dazu. Das Bild kommt über den Server, damit der Schlüssel nicht im Browser landet. */
export async function ladeKarte(verlauf: readonly Punkt[]) {
  if (verlauf.length < 2) return null
  const { zoom, lat, lon, linie } = kartenausschnitt(verlauf)
  const antwort = await frage('/map/1/staticimage', {
    layer: 'basic',
    style: 'main',
    format: 'png',
    view: 'Unified',
    center: `${lon},${lat}`,
    zoom: String(zoom),
    width: String(breite),
    height: String(hoehe),
  })
  const bild = antwort && `data:image/png;base64,${Buffer.from(await antwort.arrayBuffer()).toString('base64')}`
  return { breite, hoehe, linie, bild }
}
