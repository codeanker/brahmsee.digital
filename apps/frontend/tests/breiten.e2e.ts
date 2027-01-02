import { expect, test } from '@playwright/test'

import { sessionFor } from './helpers/session'

test.use({ storageState: sessionFor('admin') })

for (const { fenster, breite, alsSpalte } of [
  { fenster: 1440, breite: 520, alsSpalte: false },
  { fenster: 1536, breite: 480, alsSpalte: true },
  { fenster: 1920, breite: 520, alsSpalte: true },
]) {
  test(`Menü und Drawer bei ${fenster} px`, async ({ page }) => {
    // Niedriges Fenster, damit der Inhalt des Drawers scrollt
    await page.setViewportSize({ width: fenster, height: 420 })
    await page.goto('/verwaltung/zelte/bestand')

    const punkt = page.getByRole('navigation', { name: 'Hauptmenü' }).getByRole('link', { name: 'Gliederungen' })
    await expect(punkt).toHaveCSS('font-size', '14px')
    // Das Menü ist 257 px breit und hat auf beiden Seiten 20 px Abstand
    expect((await punkt.boundingBox())?.width).toBe(217)

    await page.getByRole('link', { name: 'Zelt hinzufügen' }).click()
    const drawer = page.getByRole('dialog')
    expect((await drawer.boundingBox())?.width).toBe(breite)
    await expect(drawer.getByLabel('Gehört')).toBeFocused()
    // Nur der Inhalt scrollt, neben ihm bleibt kein Streifen frei
    const kante = await drawer.evaluate((element) => ({
      drawer: element.getBoundingClientRect().right,
      fenster: document.documentElement.clientWidth,
      zuHoch: document.documentElement.scrollHeight - window.innerHeight,
    }))
    expect(kante).toEqual({ drawer: fenster, fenster, zuHoch: 0 })

    await drawer.getByLabel('Bemerkung').scrollIntoViewIfNeeded()
    await expect(drawer.getByRole('heading')).toBeInViewport({ ratio: 1 })
    await expect(drawer.getByRole('button', { name: 'Speichern' })).toBeInViewport({ ratio: 1 })

    if (!alsSpalte) return
    // Der Inhalt daneben lässt sich weiter bedienen, der Drawer bleibt dabei offen
    await page.getByRole('button', { name: 'Zelttypen' }).click({ trial: true })
    await page.getByRole('main').getByRole('heading', { level: 1 }).click()
    await expect(drawer).toBeVisible()
    await drawer.getByRole('button', { name: 'Abbrechen' }).click()
    await expect(drawer).toBeHidden()
  })
}

test('Die rechte Spalte einer Detailseite ist 360 px breit, ab 1536 px im Verhältnis 2 zu 1', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/verwaltung/persons/list')
  await page.getByRole('row').nth(1).getByRole('cell').nth(1).click()

  const links = page.getByRole('region', { name: 'Anmeldungen' })
  const rechts = page.getByRole('region', { name: 'Stammdaten' })
  await expect(links).toBeVisible()
  expect((await rechts.boundingBox())!.width).toBe(360)

  for (const width of [1536, 1920]) {
    await page.setViewportSize({ width, height: 900 })
    const breiteRechts = (await rechts.boundingBox())!.width
    expect(breiteRechts).toBeGreaterThanOrEqual(400)
    expect((await links.boundingBox())!.width / breiteRechts).toBeCloseTo(2, 1)
  }
})
