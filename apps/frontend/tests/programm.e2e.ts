import { expect, test, type Page } from '@playwright/test'
import superjson, { type SuperJSONResult } from 'superjson'

import { prisma } from '@codeanker/api/test'
import { dayjs } from '@codeanker/helpers'

import { eigeneAusschreibung } from './helpers/familie'

/** Uhrzeit in der Zeitzone des Testbrowsers, egal in welcher die Tests laufen. Alle Beispiele liegen in der Sommerzeit. */
const um = (tag: string, stunde: number) => new Date(`${tag}T${String(stunde).padStart(2, '0')}:00:00+02:00`)

/** Drei Punkte je Tag, der mittlere läuft um 11 Uhr */
function beispiel(erster: string, tage: number) {
  return Array.from({ length: tage }, (_, tag) =>
    [
      { name: 'Frühstück', von: 8, bis: 9, location: 'Speisesaal' },
      { name: 'Floßbau', von: 10, bis: 12, location: 'Strand', description: 'Badesachen und Handtuch mitbringen.' },
      { name: 'Lagerfeuer', von: 20, bis: 22, location: 'Tipi' },
    ].map(({ von, bis, ...punkt }) => ({
      ...punkt,
      id: `${tag}-${von}`,
      startingAt: um(dayjs(erster).add(tag, 'day').format('YYYY-MM-DD'), von),
      endingAt: um(dayjs(erster).add(tag, 'day').format('YYYY-MM-DD'), bis),
    }))
  ).flat()
}

type Antwort = { result: { data: SuperJSONResult } }

/** Die API liefert das Programm der Marketingseite noch nicht, der Test ergänzt es in ihrer Antwort */
async function mitProgramm(page: Page, punkte: ReturnType<typeof beispiel>, publicReadToken = 'beispiel') {
  await page.route(/unterveranstaltung\.publicGet/, async (route) => {
    const antwort = await route.fetch()
    const stelle = new URL(route.request().url()).pathname
      .split('/')
      .pop()!
      .split(',')
      .indexOf('unterveranstaltung.publicGet')
    const json = (await antwort.json()) as Antwort[]
    const seite = superjson.deserialize<object>(json[stelle]!.result.data)
    json[stelle]!.result.data = superjson.serialize({
      ...seite,
      programm: { titel: 'So laufen die Tage', punkte, publicReadToken },
    })
    await route.fulfill({ response: antwort, json })
  })
}

async function marketingseite(name: string, seitenstil: 'GEZEICHNET' | 'SCHLICHT') {
  const { id } = await eigeneAusschreibung(name)
  await prisma.unterveranstaltungLandingSettings.create({
    data: {
      unterveranstaltungId: id,
      heroTitle: 'Vier Tage Brahmsee',
      heroSubtitle: 'Komm mit',
      eventDetailsTitle: 'Darum geht es',
      eventDetailsContent: '<p>Baden und zelten</p>',
      seitenstil,
    },
  })
  return id
}

// Die Seite lädt beim Zurückgehen nach, offene Antworten sollen das Ende des Tests nicht überleben
test.afterEach(({ page }) => page.unrouteAll({ behavior: 'wait' }))

const ueberstand = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - innerWidth)

for (const stil of ['GEZEICHNET', 'SCHLICHT'] as const) {
  test(`Marketingseite zeigt einen Tag des Programms, heute ist vorausgewählt: ${stil}`, async ({ page }) => {
    const id = await marketingseite(`programm-${stil}`, stil)
    await page.clock.setFixedTime(um('2027-05-01', 11))
    const { veranstaltung } = await prisma.unterveranstaltung.findUniqueOrThrow({
      where: { id },
      select: { veranstaltung: { select: { publicReadToken: true } } },
    })
    const token = veranstaltung.publicReadToken!
    await mitProgramm(page, beispiel('2027-04-30', 4), token)
    await page.goto(`/ausschreibung/${id}`)

    const programm = page.locator('#programm')
    await expect(programm.getByRole('heading', { level: 2, name: 'So laufen die Tage' })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Programm', exact: true })).toHaveAttribute('href', /#programm$/)
    await expect(programm.getByRole('button')).toHaveCount(4)
    await expect(programm.getByRole('button', { name: 'Samstag, 1. Mai' })).toHaveAttribute('aria-pressed', 'true')
    await expect(programm.getByRole('list', { name: 'Samstag, 1. Mai' }).getByRole('listitem')).toHaveCount(3)
    await expect(programm.getByRole('listitem').filter({ hasText: 'Läuft gerade' })).toHaveText(/10:00.*bis 12:00.*Floßbau/)

    // Mit der Tastatur auf einen anderen Tag, dort läuft gerade nichts
    await programm.getByRole('button', { name: 'Sonntag, 2. Mai' }).press('Enter')
    await expect(programm.getByRole('list', { name: 'Sonntag, 2. Mai' })).toContainText('Badesachen und Handtuch')
    await expect(programm.getByText('Läuft gerade')).toHaveCount(0)

    // Am Smartphone führt der Pfeil auf der Programmseite zurück
    await page.setViewportSize({ width: 390, height: 844 })
    await programm.getByRole('link', { name: 'Programm drucken' }).click()
    await expect(page).toHaveURL(`/veranstaltung/${token}/programm`)
    await page.getByRole('button', { name: 'Zurück' }).click()
    await expect(programm).toBeVisible()
  })

  test(`Marketingseite mit einem und mit zehn Tagen Programm: ${stil}`, async ({ page }) => {
    const id = await marketingseite(`programm-tage-${stil}`, stil)
    await page.clock.setFixedTime(um('2027-05-07', 11))
    await mitProgramm(page, beispiel('2027-04-30', 10))
    const programm = page.locator('#programm')
    for (const width of [390, 768, 1440, 2560]) {
      await page.setViewportSize({ width, height: 900 })
      await page.goto(`/ausschreibung/${id}`)
      await expect(programm.getByRole('button')).toHaveCount(10)
      // Am Smartphone ist die Reihe zu heute geschoben
      const heute = programm.getByRole('button', { name: 'Freitag, 7. Mai' })
      const { x, width: breite } = (await heute.boundingBox())!
      expect(x).toBeGreaterThanOrEqual(0)
      expect(x + breite).toBeLessThanOrEqual(width)
      expect(await ueberstand(page)).toBeLessThanOrEqual(0)
    }

    await page.unrouteAll({ behavior: 'wait' })
    await mitProgramm(page, beispiel('2027-04-30', 1))
    await page.reload()
    await expect(programm.getByRole('listitem')).toHaveCount(3)
    await expect(programm.getByRole('button')).toHaveCount(0)

    await page.unrouteAll({ behavior: 'wait' })
    await mitProgramm(page, [])
    await page.reload()
    await expect(page.getByRole('heading', { name: 'Darum geht es' })).toBeVisible()
    await expect(programm).toHaveCount(0)
    await expect(page.getByRole('link', { name: 'Programm', exact: true })).toHaveCount(0)
  })

  test(`Programmseite steht im Rahmen der Anmeldung und druckt ohne Zeichnung: ${stil}`, async ({ page }) => {
    const { id } = await eigeneAusschreibung(`programmseite-${stil}`)
    const { publicReadToken, programmPunkte } = await prisma.veranstaltung.update({
      where: { id: (await prisma.unterveranstaltung.findUniqueOrThrow({ where: { id } })).veranstaltungId },
      data: { seitenstil: stil, farbwelt: 'HERBST' },
      include: { programmPunkte: true },
    })
    await page.goto(`/veranstaltung/${publicReadToken}/programm`)
    await expect(page.getByRole('heading', { level: 1, name: 'Programm' })).toBeVisible()
    await expect(page.locator('[data-motiv]')).toHaveCount(stil === 'GEZEICHNET' ? 2 : 0)
    for (const width of [390, 768, 1440, 2560]) {
      await page.setViewportSize({ width, height: 900 })
      await expect(page.getByText('Nachtwanderung').filter({ visible: true })).toHaveCount(1)
      const drucken = page.getByRole('button', { name: 'Drucken' }).filter({ visible: true })
      await expect(drucken).toHaveCount(1)
      await expect(drucken).toHaveCSS('border-radius', '9999px')
      expect(await ueberstand(page)).toBeLessThanOrEqual(0)
    }

    // Am Smartphone ein Tag wie auf der Marketingseite, auf Papier von dort trotzdem die Tabelle
    await page.setViewportSize({ width: 390, height: 844 })
    const ende = programmPunkte[0]!.endingAt.toLocaleTimeString('de-DE', {
      timeZone: 'Europe/Berlin',
      hour: '2-digit',
      minute: '2-digit',
    })
    await expect(page.getByRole('list').getByText(`bis ${ende}`)).toBeVisible()
    await expect(page.getByRole('table')).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Zurück' })).toHaveCount(0)

    await page.emulateMedia({ media: 'print' })
    await expect(page.getByRole('cell', { name: 'Nachtwanderung' })).toBeVisible()
    await expect(page.getByRole('button', { name: /^(?!Open Tanstack)/ }).filter({ visible: true })).toHaveCount(0)
    await expect(page.locator('[data-motiv]').filter({ visible: true })).toHaveCount(0)
  })
}
