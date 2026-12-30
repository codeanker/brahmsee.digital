import { describe, expect, it } from 'vitest'

import {
  abweichendeTage,
  belegt,
  einteilung,
  fehlendeArten,
  hinweise,
  jeOrtUndSchicht,
  summe,
  tage,
  type Gruppe,
  type Mahlzeit,
  type Mengen,
  type Verpflegung,
} from './rechnen'

const mengen = (personen: number): Mengen => ({
  personen,
  unter16: 0,
  omnivor: personen,
  vegetarisch: 0,
  vegan: 0,
  ohneSchwein: 0,
  ohneLaktose: 0,
  ohneGluten: 0,
  ohneFructose: 0,
  weitere: 0,
})
const mahlzeit = (id: string, type: Mahlzeit['type'], tag: string): Mahlzeit => ({ id, type, date: new Date(tag) })
const mahlzeiten = [
  mahlzeit('fr-a', 'ABENDESSEN', '2027-05-14'),
  mahlzeit('sa-f', 'FRUEHSTUECK', '2027-05-15'),
  mahlzeit('sa-a', 'ABENDESSEN', '2027-05-15'),
]
const frueh = { id: 'frueh', type: 'ABENDESSEN' as const, von: '17:30', bis: '18:15' }
const spaet = { id: 'spaet', type: 'ABENDESSEN' as const, von: '18:15', bis: '19:00' }

type Tage = Record<string, [personen: number, schichtId: string | null]>
const gruppe = (id: string, personen: number, essensortId: string | null, abendessen: string | null, jeMahlzeit: Tage): Gruppe => ({
  id,
  name: id,
  type: 'GLIEDERUNG',
  essensortId,
  gesamt: mengen(personen),
  schichten: { FRUEHSTUECK: null, MITTAGESSEN: null, ABENDESSEN: abendessen },
  jeMahlzeit: Object.fromEntries(
    Object.entries(jeMahlzeit).map(([mahlzeitId, [anzahl, schichtId]]) => [mahlzeitId, { ...mengen(anzahl), schichtId }])
  ),
})
const kiel = gruppe('Kiel', 12, 'saal', 'frueh', { 'fr-a': [10, 'frueh'], 'sa-f': [12, null], 'sa-a': [12, 'spaet'] })
const husum = gruppe('Husum', 30, 'saal', null, { 'fr-a': [30, null], 'sa-f': [30, null], 'sa-a': [30, null] })
const plan = (gruppen: Gruppe[], plaetze = 11): Verpflegung => ({
  veranstaltung: { name: 'Treffen', beginn: new Date('2027-05-14'), ende: new Date('2027-05-15'), ort: null },
  warnen: true,
  mahlzeiten,
  orte: [{ id: 'saal', name: 'Speisesaal', plaetze, verantwortlich: null }],
  schichten: [frueh, spaet],
  gruppen,
  weitere: { gesamt: [], jeMahlzeit: {} },
  namenSichtbar: true,
  betroffene: [],
})
const [freitag, samstag] = tage(mahlzeiten)

describe('Verpflegung', () => {
  it('zählt Mengen zusammen, auch ohne Einträge', () => {
    expect(summe([mengen(2), mengen(3)])).toEqual(mengen(5))
    expect(summe([])).toEqual(mengen(0))
  })

  it('fasst Mahlzeiten nach Tagen zusammen und nennt bei langen Veranstaltungen das Datum', () => {
    expect(tage(mahlzeiten).map(({ kurz, mahlzeiten }) => [kurz, mahlzeiten.length])).toEqual([
      ['Freitag', 1],
      ['Samstag', 2],
    ])
    const lang = tage([...mahlzeiten, mahlzeit('spaeter', 'ABENDESSEN', '2027-05-21')])
    expect(lang.map(({ kurz }) => kurz)).toEqual(['Fr 14.5.', 'Sa 15.5.', 'Fr 21.5.'])
  })

  it('zählt für alle Tage die ganze Gliederung, an einem Tag die Anwesenden', () => {
    expect(einteilung(kiel, undefined, 'ABENDESSEN')).toMatchObject({ personen: 12, schichtId: 'frueh' })
    expect(einteilung(kiel, freitag, 'ABENDESSEN')).toMatchObject({ personen: 10, schichtId: 'frueh' })
    expect(einteilung(kiel, freitag, 'FRUEHSTUECK')).toEqual({ personen: 0, schichtId: null })
    expect(belegt(plan([kiel]), 'saal', frueh)).toBe(12)
    expect(belegt(plan([kiel]), 'saal', frueh, samstag)).toBe(0)
    expect(belegt(plan([kiel]), 'saal', spaet, samstag)).toBe(12)
  })

  it('nennt Tage mit anderer Schicht', () => {
    expect(abweichendeTage(kiel, tage(mahlzeiten)).map(({ kurz }) => kurz)).toEqual(['Samstag'])
  })

  it('vermisst nur Schichten, die es gibt', () => {
    // Zum Frühstück sind keine Schichten angelegt
    expect(fehlendeArten(plan([husum]), husum)).toEqual(['ABENDESSEN'])
    expect(fehlendeArten(plan([kiel]), kiel)).toEqual([])
  })

  it('warnt vor vollen Schichten und fehlender Einteilung', () => {
    const ohneOrt = { ...kiel, id: 'Preetz', name: 'Preetz', essensortId: null }
    expect(hinweise(plan([kiel, husum, ohneOrt]))).toEqual({
      voll: '1 Schicht hat mehr Personen als Plätze.',
      offen: [
        'Preetz (12 Personen) hat noch keinen Essensort.',
        'Husum (30 Personen) hat noch keine Schicht beim Abendessen.',
      ],
    })
    expect(hinweise(plan([kiel], 12))).toEqual({ voll: undefined, offen: [] })
    expect(hinweise({ ...plan([kiel]), warnen: false }).voll).toBeUndefined()
  })

  it('teilt eine Mahlzeit nach Ort und Schicht auf, Nicht-Eingeteilte am Ende', () => {
    const [saal, ohne] = jeOrtUndSchicht(plan([kiel, husum, { ...kiel, essensortId: null }]), mahlzeiten[0]!)
    expect(saal!.zeilen.map(({ schicht, mengen }) => [schicht?.id, mengen.personen])).toEqual([
      ['frueh', 10],
      [undefined, 30],
    ])
    expect(ohne!.ort).toBeUndefined()
  })
})
