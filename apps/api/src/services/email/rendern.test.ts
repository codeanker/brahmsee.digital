import { describe, expect, it } from 'vitest'

import { auswahlText, baue, leereAuswahl, vollerName, zeile } from './inhalt.js'
import { inhaltSchema } from './inhaltSchema.js'
import { inhaltMjml, inhaltText, setzeEin, type Mailwerte } from './rendern.js'
import { standardtexte, startvorlagen } from './standardtexte.js'

const werte: Mailwerte = {
  texte: { vorname: '<b>Jana</b>', kinder: 'Mila', begruendung: '' },
  links: { TICKETS: 'https://example.org/tickets' },
}
const mjml = (...inhalt: Parameters<typeof baue.dokument>) => inhaltMjml(baue.dokument(...inhalt), werte, '#15803d', (id) => `/bild/${id}`)

describe('Text einer E-Mail', () => {
  it('maskiert Werte und Eingaben', () => {
    const html = mjml(baue.absatz('Moin {vorname} & <script>'))
    expect(html).toContain('&lt;b&gt;Jana&lt;/b&gt; &amp; &lt;script&gt;')
    expect(html).not.toContain('<script>')
  })

  it('lässt weg, wozu es keine Angabe gibt', () => {
    expect(mjml(baue.absatz('Begründung: {begruendung}'), baue.knopf('Programm', 'PROGRAMM'), baue.ticket(), baue.konto()).trim()).toBe('')
    const angaben = mjml(baue.angaben([['Grund', '{begruendung}'], ['Kind', '{kinder}']]))
    expect(angaben).toContain('Mila')
    expect(angaben).not.toContain('Grund')
  })

  it('hat eine Fassung ohne Gestaltung', () => {
    const inhalt = baue.dokument(baue.titel('Hallo'), baue.absatz('{begruendung}'), baue.knopf('Tickets', 'TICKETS'))
    expect(inhaltText(inhalt, werte)).toBe('Hallo\n\nTickets: https://example.org/tickets')
  })

  it('setzt Platzhalter im Betreff ein', () => {
    expect(setzeEin('{kinder} und {quatsch}', werte)).toBe('Mila und {quatsch}')
    expect(zeile('{kinder}!')).toEqual([{ type: 'platzhalter', attrs: { name: 'kinder' } }, { type: 'text', text: '!' }])
  })
})

describe('Prüfung des Dokuments', () => {
  const link = (href: string) => ({
    type: 'doc',
    content: [{ type: 'paragraph', content: [{ type: 'text', text: 'x', marks: [{ type: 'link', attrs: { href, target: '_blank' } }] }] }],
  })

  it('erlaubt nur bekannte Bausteine und sichere Links', () => {
    expect(inhaltSchema.safeParse(link('https://example.org')).success).toBe(true)
    expect(inhaltSchema.safeParse(link('javascript:alert(1)')).success).toBe(false)
    expect(inhaltSchema.safeParse({ type: 'doc', content: [{ type: 'mj-raw' }] }).success).toBe(false)
    expect(inhaltSchema.safeParse({ type: 'doc', content: [baue.knopf('x', 'ADRESSE')] }).success).toBe(false)
  })

  it('nimmt alle mitgelieferten Texte an', () => {
    for (const { inhalt } of [...Object.values(standardtexte), ...startvorlagen]) {
      expect(inhaltSchema.parse(inhalt)).toEqual(inhalt)
    }
  })
})

describe('Namen und Auswahl', () => {
  it('nennt den gemeinsamen Nachnamen einmal', () => {
    const [mila, jonte] = [{ firstname: 'Mila', lastname: 'Petersen' }, { firstname: 'Jonte', lastname: 'Petersen' }]
    expect(vollerName([mila, jonte])).toBe('Mila und Jonte Petersen')
    expect(vollerName([mila, { firstname: 'Ida', lastname: 'Thomsen' }])).toBe('Mila Petersen und Ida Thomsen')
  })

  it('beschreibt die Auswahl', () => {
    expect(auswahlText(leereAuswahl)).toBe('Bestätigte Teilnehmende')
    expect(auswahlText({ ...leereAuswahl, fotoFehlt: true, alterBis: 12 })).toBe('Bestätigte Teilnehmende ohne Foto, bis 12 Jahre')
    expect(auswahlText({ ...leereAuswahl, gruppe: 'CREW', status: 'OFFEN' })).toBe('Crew, offene Anmeldungen')
  })
})
