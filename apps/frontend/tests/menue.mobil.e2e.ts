import { expect, test } from '@playwright/test'

import { testNamen } from '@codeanker/api/test'

import { sessionFor } from './helpers/session'

test.use({ storageState: sessionFor('admin') })

test('Veranstaltung öffnen, ohne dass die Seite seitlich scrollt', async ({ page }) => {
  await page.goto('/dashboard')
  await page.getByRole('link', { name: testNamen.veranstaltung }).click()
  await expect(page.getByRole('heading', { name: testNamen.veranstaltung, level: 1 })).toBeVisible()

  const { inhalt, fenster } = await page.evaluate(() => ({
    inhalt: document.documentElement.scrollWidth,
    fenster: window.innerWidth,
  }))
  expect(inhalt).toBeLessThanOrEqual(fenster)
})
