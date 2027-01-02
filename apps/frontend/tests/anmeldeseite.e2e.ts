import { expect, test, type Page } from '@playwright/test'

import { prisma } from '@codeanker/api/test'
import { dayjs } from '@codeanker/helpers'

import { verbindlichAnmelden } from './helpers/anmeldung'
import { eigeneAusschreibung } from './helpers/familie'

type Seitenstil = 'GEZEICHNET' | 'SCHLICHT'
const breiten = [390, 1024, 1440, 2560]

async function ausschreibung(name: string, seitenstil: Seitenstil, crew = false) {
  const { id } = await eigeneAusschreibung(name, { fotoAbfragen: true })
  const { veranstaltungId, veranstaltung } = await prisma.unterveranstaltung.update({
    where: { id },
    data: { type: crew ? 'CREW' : 'GLIEDERUNG', ...(crew && { teilnahmegebuehr: 0 }) },
    include: { veranstaltung: true },
  })
  await prisma.unterveranstaltungLandingSettings.create({
    data: {
      unterveranstaltungId: id,
      heroTitle: 'Komm mit',
      heroSubtitle: 'Vier Tage am See',
      eventDetailsTitle: 'Darum geht es',
      eventDetailsContent: '',
      seitenstil,
      farbwelt: 'KUESTE',
      zeichnung: 'WASSER',
    },
  })
  await prisma.mahlzeit.create({ data: { type: 'ABENDESSEN', date: veranstaltung.beginn, veranstaltungId } })
  return { ...veranstaltung, id }
}

/** Legt die Angaben als Zwischenstand ab. Das Ausfüllen selbst prüfen `oeffentlich.e2e.ts` und `crew.e2e.ts`. */
async function zwischenstand(page: Page, id: string, { beginn, ende }: { beginn: Date; ende: Date }) {
  const kontakt = { firstname: 'Nora', lastname: 'Neumann', telefon: '0151 00000001', istErziehungsberechtigt: true }
  const entwurf = {
    stammdaten: { firstname: 'Nina', lastname: 'Neumann', birthday: '2016-02-03', gender: 'FEMALE' },
    address: { street: 'Seestraße', streetNumber: '12', zip: '24340', city: 'Eckernförde', country: 'DE' },
    kontakt: { email: `${id}@e2e.example.org`, telefon: '0151 00000000' },
    notfall: { personen: [kontakt] },
    zeitraum: { anreise: beginn, abreise: ende, naechte: [beginn] },
    erreicht: 5,
  }
  const leer = {
    essen: {
      essgewohnheit: 'VEGETARISCH',
      intoleranzen: { FRUCTOSE: false, GLUTEN: false, LAKTOSE: true, SCHWEIN: false },
      weitereIntoleranzen: [],
    },
  }
  await page.addInitScript(
    ([schluessel, text]) => sessionStorage.setItem(schluessel!, text!),
    [`anmeldung-${id}`, JSON.stringify({ ...leer, ...entwurf })]
  )
}

/** Nichts ragt über den Rand, die Karte liegt über der Zeichnung und die Ausschreibung steht am richtigen Platz */
async function pruefeRahmen(page: Page, breite: number, stil: Seitenstil) {
  // Karte und Zeichnung wechseln erst, nachdem der Browser die neue Breite gemeldet hat
  await expect(async () => {
    const { ueber, karte, seite, offen, zeichnungen } = await page.evaluate(() => {
      const seite = document.querySelector('aside')
      return {
        ueber: document.documentElement.scrollWidth - innerWidth,
        karte: document.querySelector('main')!.getBoundingClientRect().toJSON() as DOMRect,
        seite: seite?.getBoundingClientRect().toJSON() as DOMRect | undefined,
        offen: !seite?.querySelector('details'),
        zeichnungen: document.querySelectorAll('[data-motiv]').length,
      }
    })
    expect(ueber).toBeLessThanOrEqual(0)
    expect(zeichnungen > 0).toBe(stil === 'GEZEICHNET')
    if (!seite) return
    expect(offen).toBe(breite >= 1024)
    if (breite >= 1024) {
      expect(seite.left).toBeGreaterThanOrEqual(karte.right)
      // Leiste und Inhalt wachsen auf breiten Bildschirmen nicht mit
      expect(seite.right - karte.left).toBeLessThanOrEqual(1056)
    }
  }).toPass({ timeout: 5_000 })
}

for (const stil of ['GEZEICHNET', 'SCHLICHT'] as const) {
  for (const crew of [false, true]) {
    test(`Alle Schritte in jeder Breite: ${stil}, ${crew ? 'Crew' : 'Teilnehmende'}`, async ({ page }) => {
      const { id, ...veranstaltung } = await ausschreibung(`rahmen-${stil}-${crew}`, stil, crew)
      await zwischenstand(page, id, veranstaltung)
      const schritte = crew
        ? ['Wer bist du?', 'Von wann bis wann bist du dabei?', 'Was isst du?', 'Was bringst du mit?', 'Stimmt alles?']
        : ['Wen meldest du an?', 'Was isst Nina?', 'Wen rufen wir im Notfall an?', 'Stimmt alles?']

      for (const [index, titel] of schritte.entries()) {
        await page.goto(`/ausschreibung/${id}/anmeldung?schritt=${index + 1}`)
        const letzter = index + 1 === schritte.length
        const weiter = page.getByRole('button', { name: letzter ? 'Verbindlich anmelden' : /^Weiter zu/ })
        for (const width of breiten) {
          await page.setViewportSize({ width, height: 900 })
          await expect(page.getByRole('heading', { level: 1, name: titel })).toBeVisible()
          await expect(weiter).toHaveCSS('background-color', 'rgb(7, 89, 133)')
          if (width < 768) await expect(weiter).toBeInViewport({ ratio: 1 })
          await expect(page.getByText(`Schritt ${index + 1} von ${schritte.length}`)).toBeVisible({ visible: width < 768 })
          // Am Smartphone steht der Link nur im ersten Schritt
          await expect(page.getByRole('link', { name: 'Ich habe schon ein Konto' })).toHaveCount(
            width >= 768 || index === 0 ? 1 : 0
          )
          await pruefeRahmen(page, width, stil)
        }
      }

      await verbindlichAnmelden(page)
      for (const width of breiten) {
        await page.setViewportSize({ width, height: 900 })
        await expect(page.getByRole('heading', { level: 1, name: 'Nina ist angemeldet' })).toBeVisible()
        await expect(page.getByRole('heading', { name: 'Ein Foto fehlt noch' })).toBeVisible()
        await expect(page.locator('html')).toHaveClass(/farbwelt-kueste/)
        await pruefeRahmen(page, width, stil)
      }
    })
  }

  test(`Geschlossene Anmeldung in jeder Breite: ${stil}`, async ({ page }) => {
    const { id } = await ausschreibung(`rahmen-zu-${stil}`, stil)
    await prisma.unterveranstaltung.update({
      where: { id },
      data: { meldebeginn: dayjs().add(1, 'day').toDate() },
    })
    await page.goto(`/ausschreibung/${id}/anmeldung`)
    for (const width of breiten) {
      await page.setViewportSize({ width, height: 900 })
      await expect(page.getByRole('heading', { level: 1, name: 'Gerade keine Anmeldung möglich' })).toBeVisible()
      await expect(page.getByRole('link', { name: 'Zur Veranstaltung' })).toBeVisible()
      await pruefeRahmen(page, width, stil)
    }
  })
}

test('Fehler am Feld bleiben in jeder Farbwelt rot', async ({ page }) => {
  const { id } = await ausschreibung('rahmen-fehler', 'GEZEICHNET')
  await page.goto(`/ausschreibung/${id}/anmeldung`)
  await page.getByRole('button', { name: 'Weiter zur Verpflegung' }).click()
  const fehler = page.getByText('Das Feld Vorname ist ein Pflichtfeld')
  await expect(fehler).toBeVisible()
  const [rot, gruen, blau] = await fehler.evaluate((element) =>
    getComputedStyle(element).color.match(/\d+/g)!.map(Number)
  )
  expect(rot!).toBeGreaterThan(Math.max(gruen!, blau!) * 3)
})
