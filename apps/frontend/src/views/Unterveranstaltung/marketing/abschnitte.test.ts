import { describe, expect, it } from 'vitest'

import { abschnittStand } from './abschnitte'

const seite = (aenderung: object = {}) =>
  ({
    gestaltung: { seitenstil: 'GEZEICHNET', farbwelt: 'WALD', zeichnung: 'ZELTLAGER' },
    landingSettings: {
      heroTitle: 'Titel',
      heroSubtitle: 'Untertitel',
      faqEmail: 'fahrten@example.org',
      miscellaneousItems: [{}, {}, {}],
    },
    heroImages: [{}],
    faqs: { Anreise: [{}, {}], Gepäck: [{}] },
    kontaktName: 'Kim',
    kontaktTelefon: '000',
    ohneText: false,
    ...aenderung,
  }) as unknown as Parameters<typeof abschnittStand>[0]

describe('abschnittStand', () => {
  it('ist mit allen Angaben vollständig', () => {
    const stand = abschnittStand(seite())
    expect(Object.values(stand).every(({ vollstaendig }) => vollstaendig)).toBe(true)
    expect(stand.fragen.text).toBe('3 Fragen in 2 Kategorien')
  })

  it('beschreibt die Gestaltung, sie ist immer vollständig', () => {
    expect(abschnittStand(seite()).gestaltung).toEqual({
      text: 'Gezeichnet, Farbwelt Wald, Zeltlager',
      vollstaendig: true,
    })
    const gestaltung = { seitenstil: 'SCHLICHT', farbwelt: 'KUESTE', zeichnung: 'FEST' }
    expect(abschnittStand(seite({ gestaltung })).gestaltung.text).toBe('Schlicht, Farbwelt Küste')
  })

  it('nennt, was fehlt', () => {
    expect(abschnittStand(seite({ kontaktTelefon: null })).kontakt).toEqual({
      text: 'Telefonnummer fehlt',
      vollstaendig: false,
    })
    const leer = abschnittStand(seite({ landingSettings: null, kontaktName: '', kontaktTelefon: '', faqs: {} }))
    expect(leer.kontakt.text).toBe('Name, E-Mail und Telefonnummer fehlen')
    expect(leer.kopfbereich.text).toBe('Titel und Untertitel fehlen')
    expect(leer.gruende).toEqual({ text: '0 von 3 ausgefüllt', vollstaendig: false })
    expect(leer.fragen).toEqual({ text: 'Noch keine Fragen', vollstaendig: false })
  })
})
