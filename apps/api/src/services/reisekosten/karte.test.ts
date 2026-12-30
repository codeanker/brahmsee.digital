import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('../../config.js', () => ({ default: { tomtom: { apiKey: 'test' } } }))
vi.mock('../../logger.js', () => ({ logger: { warn: vi.fn() } }))

const { berechneStrecke, duenneAus, kartenausschnitt, ladeKarte, sucheAdressen } = await import('./karte.js')

const halt = (lat: number | null, lon: number | null) => ({ text: '', ort: '', lat, lon })
const antworte = (inhalt: unknown, status = 200) =>
  vi.spyOn(globalThis, 'fetch').mockImplementation(() => Promise.resolve(new Response(JSON.stringify(inhalt), { status })))

afterEach(() => vi.restoreAllMocks())

describe('Strecke', () => {
  const route = {
    routes: [
      {
        summary: { lengthInMeters: 143_600, travelTimeInSeconds: 6000 },
        legs: [{ points: [{ latitude: 54.4, longitude: 11.1 }, { latitude: 54.2, longitude: 9.9 }] }],
      },
    ],
  }

  it('rechnet in ganze Kilometer um und fragt dieselbe Strecke nur einmal ab', async () => {
    const fetch = antworte(route)
    const orte = [halt(54.4, 11.1), halt(54.2, 9.9)]
    const strecke = { km: 144, minuten: 100, verlauf: [[54.4, 11.1], [54.2, 9.9]] }
    expect(await berechneStrecke(orte, 'SCHNELLSTE')).toEqual(strecke)
    expect(await berechneStrecke(orte, 'SCHNELLSTE')).toEqual(strecke)
    expect(fetch).toHaveBeenCalledTimes(1)
    expect((fetch.mock.calls[0]![0] as URL).href).toContain('/calculateRoute/54.4,11.1:54.2,9.9/json?routeType=fastest')
  })

  it('bleibt leer ohne Koordinaten und wenn der Dienst ausfällt', async () => {
    const fetch = antworte({}, 503)
    expect(await berechneStrecke([halt(null, null), halt(54, 10)], 'SCHNELLSTE')).toBeNull()
    expect(fetch).not.toHaveBeenCalled()
    expect(await berechneStrecke([halt(53, 9), halt(54, 10)], 'KUERZESTE')).toBeNull()
  })

  it('behält beim Ausdünnen Anfang und Ende', () => {
    const punkte = Array.from({ length: 1000 }, (_, i): [number, number] => [54, i / 1000])
    const wenige = duenneAus(punkte, 100)
    expect(wenige.length).toBeLessThanOrEqual(101)
    expect([wenige[0], wenige.at(-1)]).toEqual([punkte[0], punkte.at(-1)])
  })
})

describe('Karte', () => {
  it('zeigt die ganze Strecke, Norden ist oben', () => {
    const { linie, lat, lon } = kartenausschnitt([[54.44, 11.19], [54.21, 9.91]])
    for (const [x, y] of linie) {
      expect(x).toBeGreaterThanOrEqual(40)
      expect(x).toBeLessThanOrEqual(760)
      expect(y).toBeGreaterThanOrEqual(40)
      expect(y).toBeLessThanOrEqual(264)
    }
    expect(linie[0]![1]).toBeLessThan(linie[1]![1]!)
    expect(lon).toBeCloseTo(10.55)
    expect(lat).toBeCloseTo(54.325, 2)
  })

  it('zeigt die Linie auch ohne Bild', async () => {
    antworte({}, 500)
    expect(await ladeKarte([[54.44, 11.19], [54.21, 9.91]])).toMatchObject({ bild: null, breite: 800 })
  })
})

it('Adressen ohne Ort nehmen den ganzen Text', async () => {
  antworte({ results: [{ address: { freeformAddress: 'Seeweg 1, 24631 Langwedel' }, position: { lat: 54, lon: 10 } }] })
  expect(await sucheAdressen('Seeweg')).toEqual([
    { text: 'Seeweg 1, 24631 Langwedel', ort: 'Seeweg 1, 24631 Langwedel', lat: 54, lon: 10 },
  ])
})
