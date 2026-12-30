import { expect, test } from '@playwright/test'

import { sessionFor } from './helpers/session'

test.use({
  storageState: sessionFor('teilnehmer'),
  serviceWorkers: 'allow',
  // Das Zertifikat der Testumgebung ist selbst ausgestellt, dafür startet sonst kein Service Worker
  launchOptions: { args: ['--ignore-certificate-errors'] },
})

test('Ticket geht ohne Netz auf und nach dem Abmelden nicht mehr', async ({ page, context }) => {
  const ticket = page.getByRole('article', { name: 'Ticket für Momo Testkind' })
  const leiste = page.getByRole('navigation', { name: 'Hauptmenü' })
  await page.goto('/tickets')
  await expect(ticket).toBeVisible()
  await expect(page.getByText('Auf dem Gerät gespeichert, geht auch ohne Netz')).toBeVisible()
  await expect(page.getByText('Kein Netz.')).toBeHidden()
  // Beim zweiten Öffnen läuft alles durch den Service Worker
  await page.reload()
  await expect(page.getByText('Auf dem Gerät gespeichert, geht auch ohne Netz')).toBeVisible()

  await context.setOffline(true)
  await page.goto('/tickets')
  await expect(ticket).toBeVisible()
  await expect(page.getByText('Kein Netz.')).toBeVisible()
  await leiste.getByRole('link', { name: 'Programm' }).click()
  await expect(page.getByRole('heading', { name: 'Programm', level: 1 })).toBeVisible()

  await context.setOffline(false)
  await page.goto('/tickets')
  await expect(ticket).toBeVisible()
  await expect(page.getByText('Kein Netz.')).toBeHidden()

  await leiste.getByRole('link', { name: 'Profil' }).click()
  // Auf der Ticketseite heißt ein anderer Knopf genauso
  await expect(page.getByRole('heading', { name: 'Profil', level: 1 })).toBeVisible()
  await page.getByRole('button', { name: 'Abmelden' }).click()
  await expect(page).toHaveURL(/login/)
  expect(await page.evaluate(() => [localStorage, sessionStorage].flatMap((s) => Object.keys(s)))).not.toContain(
    'offlineKopie'
  )
  await context.setOffline(true)
  await page.goto('/tickets')
  await expect(page).toHaveURL(/login/)
  await expect(ticket).toBeHidden()
})

test('Antworten der API liegen nicht im Speicher des Service Workers', async ({ page }) => {
  await page.goto('/tickets')
  await expect(page.getByText('Auf dem Gerät gespeichert, geht auch ohne Netz')).toBeVisible()
  await page.reload()
  await expect(page.getByRole('article', { name: 'Ticket für Momo Testkind' })).toBeVisible()
  const adressen = await page.evaluate(async () => {
    const caches = await window.caches.keys()
    const listen = await Promise.all(caches.map(async (name) => (await window.caches.open(name)).keys()))
    return listen.flat().map(({ url }) => new URL(url).pathname)
  })
  expect(adressen).toContain('/')
  expect(adressen.filter((pfad) => pfad.startsWith('/api'))).toEqual([])
})
