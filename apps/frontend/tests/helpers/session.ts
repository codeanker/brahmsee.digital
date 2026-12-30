import path from 'node:path'

import type { Page } from '@playwright/test'

import { testAccounts, testPassword, type TestAccount } from '@codeanker/api/test'

/** Datei mit der gespeicherten Anmeldung einer Rolle, siehe login.setup.ts */
export function sessionFor(account: TestAccount) {
  return path.join(import.meta.dirname, '..', '.auth', `${account}.json`)
}

export async function loginAs(page: Page, account: TestAccount) {
  await page.goto('/login')
  await page.getByPlaceholder('E-Mail').fill(testAccounts[account].email)
  await page.getByPlaceholder('Passwort').fill(testPassword)
  await page.getByRole('button', { name: 'Anmelden', exact: true }).click()
  await page.waitForURL((url) => !url.pathname.startsWith('/login'))
}
