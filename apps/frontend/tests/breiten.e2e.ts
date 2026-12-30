import { expect, test } from '@playwright/test'

import { sessionFor } from './helpers/session'

test.use({ storageState: sessionFor('admin') })

for (const { fenster, breite, alsSpalte } of [
  { fenster: 1440, breite: 520, alsSpalte: false },
  { fenster: 1536, breite: 440, alsSpalte: true },
  { fenster: 1920, breite: 440, alsSpalte: true },
]) {
  test(`Menü und Drawer bei ${fenster} px`, async ({ page }) => {
    // Niedriges Fenster, damit der Inhalt des Drawers scrollt
    await page.setViewportSize({ width: fenster, height: 420 })
    await page.goto('/verwaltung/orte/liste')

    const punkt = page.getByRole('navigation', { name: 'Hauptmenü' }).getByRole('link', { name: 'Gliederungen' })
    await expect(punkt).toHaveCSS('font-size', '14px')
    // Das Menü ist 257 px breit und hat auf beiden Seiten 20 px Abstand
    expect((await punkt.boundingBox())?.width).toBe(217)

    await page.getByRole('link', { name: 'Ort anlegen' }).click()
    const drawer = page.getByRole('dialog')
    expect((await drawer.boundingBox())?.width).toBe(breite)
    await expect(drawer.getByLabel('Name', { exact: false }).first()).toBeFocused()
    // Nur der Inhalt scrollt, neben ihm bleibt kein Streifen frei
    const kante = await drawer.evaluate((element) => ({
      drawer: element.getBoundingClientRect().right,
      fenster: document.documentElement.clientWidth,
      zuHoch: document.documentElement.scrollHeight - window.innerHeight,
    }))
    expect(kante).toEqual({ drawer: fenster, fenster, zuHoch: 0 })

    await drawer.getByLabel('Land').scrollIntoViewIfNeeded()
    await expect(drawer.getByRole('heading')).toBeInViewport({ ratio: 1 })
    await expect(drawer.getByRole('button', { name: 'Speichern' })).toBeInViewport({ ratio: 1 })

    if (!alsSpalte) return
    // Der Inhalt daneben lässt sich weiter bedienen, der Drawer bleibt dabei offen
    await page.getByPlaceholder('Name oder Adresse suchen').fill('Test')
    await expect(page.getByPlaceholder('Name oder Adresse suchen')).toHaveValue('Test')
    await expect(drawer).toBeVisible()
    await drawer.getByRole('button', { name: 'Abbrechen' }).click()
    await expect(drawer).toBeHidden()
  })
}

test('Detailseiten haben zwei Spalten im Verhältnis 2 zu 1, der Drawer liegt darüber', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 900 })
  await page.goto('/verwaltung/persons/list')
  await page.getByRole('row').nth(1).getByRole('cell').nth(1).click()

  const links = page.getByRole('region', { name: 'Anmeldungen' })
  await expect(links).toBeVisible()
  const breiteLinks = (await links.boundingBox())!.width
  const breiteRechts = (await page.getByRole('region', { name: 'Stammdaten' }).boundingBox())!.width
  expect(breiteLinks / breiteRechts).toBeCloseTo(2, 1)

  await page.getByRole('button', { name: 'Bearbeiten', exact: true }).click()
  expect((await page.getByRole('dialog').boundingBox())?.width).toBe(520)
})
