import { expect, test } from '@playwright/test'

import { sessionFor } from './helpers/session'

test.use({ storageState: sessionFor('teilnehmer') })

test('Untere Leiste führt durch alle Seiten, keine scrollt seitlich', async ({ page }) => {
  await page.goto('/start')
  const leiste = page.getByRole('navigation', { name: 'Hauptmenü' })
  const seiten = {
    Tickets: page.getByRole('article', { name: 'Ticket für Momo Testkind' }),
    Programm: page.getByRole('heading', { name: 'Programm', level: 1 }),
    Profil: page.getByRole('heading', { name: 'Meine Kinder' }),
    Start: page.getByRole('heading', { name: 'Moin, Tilda' }),
  }
  for (const [name, inhalt] of Object.entries(seiten)) {
    await leiste.getByRole('link', { name }).click()
    await expect(leiste.getByRole('link', { name })).toHaveAttribute('aria-current', 'page')
    await expect(inhalt).toBeVisible()
    const { inhaltBreite, fenster } = await page.evaluate(() => ({
      inhaltBreite: document.documentElement.scrollWidth,
      fenster: window.innerWidth,
    }))
    expect(inhaltBreite).toBeLessThanOrEqual(fenster)
  }
})

test('Person öffnen und zurück zur Übersicht', async ({ page }) => {
  await page.goto('/profil')
  await page.getByRole('link', { name: /^Momo/ }).click()
  await expect(page.getByRole('heading', { name: 'Momo Testkind' })).toBeVisible()
  await page.getByRole('main').getByRole('link', { name: 'Profil' }).click()
  await expect(page.getByRole('heading', { name: 'Meine Kinder' })).toBeVisible()
})
