import { expect, test } from '@playwright/test'

import { createTestAccount, prisma, testAccounts, testPassword } from '@codeanker/api/test'

import { loginAs } from './helpers/session'

test.describe('Login', () => {
  test('Mit E-Mail und Passwort anmelden und wieder abmelden', async ({ page }) => {
    await loginAs(page, 'admin')
    await expect(page.getByRole('heading', { name: 'Veranstaltungen', level: 1 })).toBeVisible()

    await page.getByRole('button', { name: 'Abmelden' }).click()
    await expect(page).toHaveURL(/\/login/)
  })

  test('Ein falsches Passwort wird abgelehnt', async ({ page }) => {
    await page.goto('/login')
    await page.getByPlaceholder('E-Mail').fill(testAccounts.admin.email)
    await page.getByPlaceholder('Passwort').fill('falsch')
    await page.getByRole('button', { name: 'Anmelden', exact: true }).click()

    await expect(page.getByText('Email or password is incorrect')).toBeVisible()
    await expect(page).toHaveURL(/\/login/)
  })

  test('Ohne Anmeldung führt jede Seite zum Login', async ({ page }) => {
    await page.goto('/verwaltung/accounts/list')
    await expect(page).toHaveURL(/\/login\?redirect=/)
  })

  test('Passwort kann zurückgesetzt werden', async ({ page }) => {
    const email = 'vergesslich@e2e.example.org'
    const neuesPasswort = `${testPassword}-neu`
    const account = await createTestAccount({
      email,
      firstname: 'Vera',
      lastname: 'Vergesslich',
      role: 'GLIEDERUNG_ADMIN',
    })

    await page.goto('/login')
    await page.getByRole('link', { name: 'Passwort vergessen?' }).click()
    // Auch die Login-Seite hat ein Feld „E-Mail“, erst die neue Seite abwarten
    await expect(page.getByRole('heading', { name: 'Passwort vergessen' })).toBeVisible()
    await page.getByPlaceholder('E-Mail').fill(email)
    await page.getByRole('button', { name: 'Zurücksetzen' }).click()
    await expect(page.getByText('Wir haben Dir einen Link zum Zurücksetzen')).toBeVisible()

    // Die E-Mail wird im Test nicht verschickt, der Link steht in der Datenbank
    const { passwordResetToken } = await prisma.account.findUniqueOrThrow({ where: { id: account.id } })
    await page.goto(`/password-reset/${passwordResetToken}`)
    await page.getByPlaceholder('Passwort').fill(neuesPasswort)
    await page.getByRole('button', { name: 'Zurücksetzen abschließen' }).click()
    await expect(page.getByText('Wir haben dein Passwort geändert.')).toBeVisible()

    await page.goto('/login')
    await page.getByPlaceholder('E-Mail').fill(email)
    await page.getByPlaceholder('Passwort').fill(neuesPasswort)
    await page.getByRole('button', { name: 'Anmelden', exact: true }).click()
    await expect(page.getByRole('heading', { name: 'Veranstaltungen', level: 1 })).toBeVisible()
  })
})
