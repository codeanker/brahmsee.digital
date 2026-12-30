import { expect, test } from '@playwright/test'

import { prisma, testNamen } from '@codeanker/api/test'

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

test('Anwesenheit auf dem Smartphone abhaken', async ({ page }) => {
  // Eigene Person, damit der Stand der anderen Tests unberührt bleibt
  const veranstaltung = await prisma.veranstaltung.findFirstOrThrow({
    where: { name: testNamen.vergangeneVeranstaltung },
  })
  const gliederung = await prisma.gliederung.findFirstOrThrow({ where: { name: testNamen.gliederung } })
  await prisma.anmeldung.create({
    data: {
      status: 'BESTAETIGT',
      unterveranstaltung: {
        create: {
          veranstaltungId: veranstaltung.id,
          gliederungId: gliederung.id,
          maxTeilnehmende: 20,
          teilnahmegebuehr: 50_00,
          meldebeginn: veranstaltung.meldebeginn,
          meldeschluss: veranstaltung.meldeschluss,
        },
      },
      person: {
        create: {
          firstname: 'Juna',
          lastname: 'Testkind',
          email: 'juna@e2e.example.org',
          telefon: '+49 4300 000001',
          notfallkontakte: { create: { firstname: 'Toni', lastname: 'Testkind', telefon: '+49 4300 000002' } },
        },
      },
    },
  })

  await page.goto(`/verwaltung/veranstaltung/${veranstaltung.id}/anwesenheit`)
  await expect(page.getByRole('link', { name: 'Notfallkontakt von Juna Testkind anrufen' })).toHaveAttribute(
    'href',
    'tel:+494300000002'
  )
  const haken = page.getByRole('checkbox', { name: 'Juna Testkind ist da' })
  await haken.click()
  await expect(haken).toHaveAttribute('aria-checked', 'true')
  await page.getByRole('button', { name: /^Fehlt noch/ }).click()
  await expect(haken).toHaveCount(0)
})
