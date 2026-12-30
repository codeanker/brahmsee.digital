import { expect, test, type Page } from '@playwright/test'

import { prisma, testNamen } from '@codeanker/api/test'

import { sessionFor } from './helpers/session'

const karte = (page: Page, name: string) =>
  page.locator('section').filter({ has: page.getByRole('heading', { name, level: 2, exact: true }) })

async function anmeldungenVon(veranstaltung: string) {
  const { id } = await prisma.veranstaltung.findFirstOrThrow({ where: { name: veranstaltung } })
  return `/verwaltung/veranstaltung/${id}/anmeldungen`
}

test.describe('Anmeldung als Admin', () => {
  test.use({ storageState: sessionFor('admin') })

  test('Detailseite zeigt alle Bereiche und speichert Notizen', async ({ page }) => {
    await page.goto(await anmeldungenVon(testNamen.veranstaltung))
    await page.getByText('Momo Testkind').click()
    await expect(page).toHaveURL(/\/anmeldungen\/[0-9a-f-]{36}$/)
    await expect(page.getByRole('heading', { name: 'Momo Testkind', level: 1 })).toBeVisible()

    for (const name of ['Anmeldung', 'Anwesenheit und Verpflegung', 'Zusätzliche Angaben', 'Kontakt', 'Verlauf']) {
      await expect(karte(page, name)).toBeVisible()
    }

    const verlauf = karte(page, 'Verlauf')
    await expect(verlauf.getByRole('button', { name: 'Notiz speichern' })).toBeDisabled()
    await verlauf.getByRole('textbox', { name: 'Interne Notiz' }).fill('Bringt ein eigenes Zelt mit')
    await verlauf.getByRole('button', { name: 'Notiz speichern' }).click()
    await expect(verlauf.getByRole('listitem').getByText('Bringt ein eigenes Zelt mit')).toBeVisible()

    await verlauf.getByRole('button', { name: 'Notiz löschen' }).click()
    await expect(verlauf.getByText('Bringt ein eigenes Zelt mit')).toHaveCount(0)
  })

  test('Kontakt in der Seitenblende ändern', async ({ page }) => {
    await page.goto(await anmeldungenVon(testNamen.veranstaltung))
    await page.getByText('Momo Testkind').click()
    await page.getByRole('button', { name: 'Kontakt bearbeiten' }).click()

    const blende = page.getByRole('dialog', { name: 'Kontakt bearbeiten' })
    await blende.getByLabel(/^Telefon/).fill('0151 00000077')
    await blende.getByRole('button', { name: 'Speichern' }).click()

    await expect(blende).toHaveCount(0)
    await expect(karte(page, 'Kontakt').getByText('0151 00000077')).toBeVisible()
  })

  test('Filter speichern und wieder anwenden', async ({ page }) => {
    await page.goto(await anmeldungenVon(testNamen.veranstaltung))
    await page.getByPlaceholder('Name suchen').fill('Momo Testkind')
    await expect(page.getByRole('row', { name: /Ylvi Testkind/ })).toHaveCount(0)

    await page.getByRole('button', { name: 'Filter speichern' }).click()
    await page.getByLabel('Name des Filters').fill('Nur Momo')
    await page.getByRole('button', { name: 'Speichern', exact: true }).click()

    await page.reload()
    await expect(page.getByRole('row', { name: /Ylvi Testkind/ })).toBeVisible()
    await page.getByRole('button', { name: /^Gespeicherte Filter/ }).click()
    await page.getByRole('button', { name: 'Nur Momo', exact: true }).click()
    await expect(page.getByRole('row', { name: /Ylvi Testkind/ })).toHaveCount(0)
  })
})

test.describe('Anmeldung als Teilnehmende', () => {
  test.use({ storageState: sessionFor('teilnehmer') })

  test('Eigene Anmeldung ohne Verlauf und Entscheidung', async ({ page }) => {
    await page.goto('/tickets')
    await page.getByRole('link', { name: 'Alle Angaben' }).click()
    await expect(karte(page, 'Kontakt')).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Verlauf' })).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Anmeldung bestätigen' })).toHaveCount(0)
  })

  test('Fremde Anmeldung bleibt verborgen', async ({ page }) => {
    const { id } = await prisma.anmeldung.findFirstOrThrow({ where: { person: { firstname: 'Ylvi' } } })
    await page.goto(`/my/anmeldungen/${id}`)
    await expect(page.getByText('Diese Anmeldung gibt es nicht')).toBeVisible()
  })
})
