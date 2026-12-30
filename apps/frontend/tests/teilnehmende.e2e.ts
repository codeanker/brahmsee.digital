import { expect, test } from '@playwright/test'

import { prisma, setLoginCode } from '@codeanker/api/test'

import { loginAlsFamilie } from './helpers/familie'
import { sessionFor } from './helpers/session'

test('Start führt zu Ticket und Programm', async ({ page }) => {
  const { veranstaltung: name } = await loginAlsFamilie(page, 'start')
  await expect(page.getByRole('heading', { name: 'Moin, Fenja' })).toBeVisible()

  const veranstaltung = page.getByRole('region', { name })
  await expect(veranstaltung.getByRole('link', { name: /Nele.*Bestätigt/ })).toBeVisible()
  await veranstaltung.getByRole('link', { name: /Ole.*Wird noch geprüft/ }).click()
  await expect(page.getByRole('navigation', { name: 'Tickets' }).getByRole('link', { name: 'Ole' })).toHaveAttribute(
    'aria-current',
    'page'
  )

  await page.getByRole('link', { name: 'Alles ansehen' }).click()
  await expect(page.getByRole('heading', { name: 'Programm', level: 1 })).toBeVisible()
  await expect(page.getByRole('cell', { name: 'Nachtwanderung' })).toBeVisible()
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'In den Kalender' }).click()
  expect((await download).suggestedFilename()).toMatch(/\.ics$/)
})

test('Bemerkung ändern und ein Kind abmelden', async ({ page }) => {
  const { ole } = await loginAlsFamilie(page, 'abmelden')
  await page.goto(`/tickets/${ole.id}`)

  await page.getByRole('button', { name: 'Bemerkung ändern' }).click()
  const blende = page.getByRole('dialog', { name: 'Bemerkung ändern' })
  await blende.getByLabel('Bemerkung').fill('Kommt erst am Samstag')
  await blende.getByRole('button', { name: 'Speichern' }).click()
  await expect(blende).toHaveCount(0)
  await expect(page.getByText('Kommt erst am Samstag')).toBeVisible()

  await page.getByRole('button', { name: 'Ole abmelden' }).click()
  await expect(page.getByRole('alertdialog')).toContainText('Es entstehen keine Kosten')
  await page.getByRole('button', { name: 'Verbindlich abmelden' }).click()
  await expect(page.getByText('Ole ist abgemeldet.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Ole abmelden' })).toHaveCount(0)
  expect((await prisma.anmeldung.findUniqueOrThrow({ where: { id: ole.id } })).status).toBe('STORNIERT')
})

test('Profil ändern, Person anlegen und wieder löschen', async ({ page }) => {
  const { nele } = await loginAlsFamilie(page, 'profil')
  await page.goto(`/profil/${nele.personId}`)

  await page.getByRole('button', { name: 'Vegan', exact: true }).click()
  await page.getByRole('button', { name: 'Hinzufügen', exact: true }).click()
  const kontakt = page.getByRole('dialog', { name: 'Notfallkontakt hinzufügen' })
  await kontakt.getByLabel(/^Vorname/).fill('Greta')
  await kontakt.getByLabel(/^Nachname/).fill('Familie')
  await kontakt.getByLabel(/^Telefon/).fill('0151 00000088')
  await kontakt.getByRole('button', { name: 'Übernehmen' }).click()
  await page.getByRole('button', { name: 'Speichern', exact: true }).click()
  await expect(page.getByText('Änderungen gespeichert')).toBeVisible()
  await page.reload()
  await expect(page.getByRole('cell', { name: 'Greta Familie', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Vegan', exact: true })).toHaveAttribute('aria-pressed', 'true')

  await page.getByRole('button', { name: 'Person hinzufügen' }).click()
  const neu = page.getByRole('dialog', { name: 'Person hinzufügen' })
  await neu.getByLabel(/^Vorname/).fill('Pia')
  await neu.getByLabel(/^Geburtsdatum/).fill('04.05.2018')
  await neu.getByLabel(/^Geburtsdatum/).press('Enter')
  await neu.getByRole('button', { name: /Geschlecht/ }).click()
  await page.getByRole('option', { name: 'Weiblich' }).click()
  await neu.getByRole('button', { name: 'Anlegen' }).click()
  await expect(page.getByRole('heading', { name: 'Pia Familie' })).toBeVisible()

  await page.getByRole('button', { name: 'Löschen', exact: true }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Löschen' }).click()
  await expect(page.getByRole('link', { name: /Pia Familie/ })).toHaveCount(0)
})

test('E-Mail-Adresse mit einem Code ändern', async ({ page }) => {
  const { email, account } = await loginAlsFamilie(page, 'umzug')
  const neueEmail = 'umgezogen@e2e.example.org'
  await page.goto('/profil')
  await page.getByRole('button', { name: 'E-Mail ändern' }).click()
  const blende = page.getByRole('dialog', { name: 'E-Mail ändern' })
  await blende.getByLabel(/^Neue E-Mail-Adresse/).fill(neueEmail)
  await blende.getByRole('button', { name: 'Code senden' }).click()
  await expect(blende.getByText(neueEmail)).toBeVisible()

  await expect.poll(() => prisma.loginCode.count({ where: { accountId: account.id, neueEmail } })).toBe(1)
  await setLoginCode(email, '730154')
  await blende.getByLabel(/^Code/).fill('730154')
  await blende.getByRole('button', { name: 'Bestätigen' }).click()
  await expect(page.getByText('Deine neue E-Mail-Adresse gilt ab sofort.')).toBeVisible()
  expect((await prisma.account.findUniqueOrThrow({ where: { id: account.id } })).email).toBe(neueEmail)
})

test('Konto löschen lässt die Anmeldungen bei der Gliederung', async ({ page }) => {
  const { account, nele } = await loginAlsFamilie(page, 'geloescht')
  await page.goto('/profil')
  await page.getByRole('button', { name: 'Konto löschen' }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Konto löschen' }).click()
  await expect(page).toHaveURL(/\/login/)
  expect(await prisma.account.count({ where: { id: account.id } })).toBe(0)
  expect((await prisma.anmeldung.findUniqueOrThrow({ where: { id: nele.id } })).status).toBe('BESTAETIGT')
})

test.describe('Fremde Daten', () => {
  test.use({ storageState: sessionFor('teilnehmer') })

  test('Tickets und Profil zeigen nur Eigenes', async ({ page }) => {
    const { id, personId } = await prisma.anmeldung.findFirstOrThrow({ where: { person: { firstname: 'Ylvi' } } })
    await page.goto(`/tickets/${id}`)
    await expect(page.getByText('Momo Testkind')).toBeVisible()
    await expect(page.getByText('Ylvi')).toHaveCount(0)
    await page.goto(`/profil/${personId}`)
    await expect(page.getByRole('navigation', { name: 'Personen' })).toBeVisible()
    await expect(page.getByText('Ylvi')).toHaveCount(0)
  })
})
