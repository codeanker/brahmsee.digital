import { describe, expect, it } from 'vitest'

import { rechneAusgabe, rechneBedarf, rechneBestand, tshirtPreis } from './rechnen.js'

const groessen = [
  { id: 's', reserve: 5 },
  { id: 'm', reserve: 0 },
]
const gruppen: Parameters<typeof rechneBedarf>[1] = [
  { id: 'kiel', type: 'GLIEDERUNG', mengen: { s: 3, m: 2 } },
  { id: 'husum', type: 'GLIEDERUNG', mengen: { s: 1 } },
  { id: 'crew', type: 'CREW', mengen: { m: 4 } },
]

describe('rechneBedarf', () => {
  it('trennt Teilnehmende, Crew und Reserve', () => {
    expect(rechneBedarf(groessen, gruppen)).toMatchObject([
      { teilnehmende: 4, crew: 0, reserve: 5, zusammen: 9 },
      { teilnehmende: 2, crew: 4, reserve: 0, zusammen: 6 },
    ])
  })
})

describe('rechneBestand', () => {
  const bestellung = { art: 'BESTELLUNG' as const, gruppeId: null, mengen: { s: 9, m: 6 } }
  const ausgabe = { art: 'AUSGABE' as const, gruppeId: 'kiel', mengen: { s: 3, m: 2 } }

  it('hält vorbestellte zurück, bis die Gruppe sie hat', () => {
    expect(rechneBestand(groessen, gruppen, [bestellung, ausgabe])).toMatchObject([
      { bestellt: 9, ausgegeben: 3, da: 6, vorbestellt: 1, frei: 5 },
      { bestellt: 6, ausgegeben: 2, da: 4, vorbestellt: 4, frei: 0 },
    ])
  })
  it('zieht den Verkauf ab und verrechnet eine Zählung', () => {
    const verkauf = { art: 'VERKAUF' as const, gruppeId: null, mengen: { s: 2 } }
    const zaehlung = { art: 'ZAEHLUNG' as const, gruppeId: null, mengen: { s: -1, m: -3 } }
    expect(rechneBestand(groessen, gruppen, [bestellung, ausgabe, verkauf, zaehlung])).toMatchObject([
      { verkauft: 2, da: 3, frei: 2 },
      // Fehlt etwas, ist nichts frei, auch wenn die Vorbestellungen nicht mehr reichen
      { da: 1, vorbestellt: 4, frei: 0 },
    ])
  })
})

describe('rechneAusgabe', () => {
  it('zeigt nach der Ausgabe die mitgenommene Menge', () => {
    const ausgabe = { art: 'AUSGABE' as const, gruppeId: 'kiel', mengen: { s: 1 } }
    const zeilen = rechneAusgabe(gruppen, [ausgabe])
    expect(zeilen.filter(({ ausgegeben }) => ausgegeben)).toMatchObject([{ gruppe: { id: 'kiel' }, mengen: { s: 1 } }])
    for (const { gruppe, mengen } of zeilen.filter(({ ausgegeben }) => !ausgegeben)) expect(mengen).toBe(gruppe.mengen)
  })
})

describe('tshirtPreis', () => {
  const angebot = { preisVorbestellt: 1800, crewKostenlos: true, imBeitragEnthalten: false }
  it('gilt für Teilnehmende', () => {
    expect(tshirtPreis(angebot, 'GLIEDERUNG')).toBe(1800)
  })
  it('entfällt für die Crew oder mit dem Beitrag', () => {
    expect(tshirtPreis(angebot, 'CREW')).toBe(0)
    expect(tshirtPreis({ ...angebot, crewKostenlos: false }, 'CREW')).toBe(1800)
    expect(tshirtPreis({ ...angebot, imBeitragEnthalten: true }, 'GLIEDERUNG')).toBe(0)
  })
})
