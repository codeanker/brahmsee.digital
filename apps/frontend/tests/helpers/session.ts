import path from 'node:path'

import type { Page } from '@playwright/test'

import { appCode, prisma, setLoginCode, testAccounts, testPassword, type TestAccount } from '@codeanker/api/test'

/** Datei mit der gespeicherten Anmeldung einer Rolle, siehe login.setup.ts */
export function sessionFor(account: TestAccount) {
  return path.join(import.meta.dirname, '..', '.auth', `${account}.json`)
}

export async function loginMitPasswort(page: Page, email: string, passwort = testPassword) {
  await page.goto('/login/verwaltung')
  await page.getByLabel('E-Mail-Adresse').fill(email)
  await page.getByPlaceholder('Passwort').fill(passwort)
  await page.getByRole('button', { name: 'Anmelden', exact: true }).click()
}

/**
 * Fordert auf der Login-Seite einen Code an. Der echte Code steht nur in der E-Mail, die im Test niemand bekommt.
 * Darum setzt der Test für den angelegten Eintrag einen bekannten Code ein.
 */
export async function codeAnfordern(page: Page, email: string, code = '481926') {
  const vorher = new Date()
  await page.goto('/login')
  await page.getByLabel('E-Mail-Adresse').fill(email)
  await page.getByRole('button', { name: 'Code senden' }).click()
  await page.getByRole('heading', { name: 'Code eingeben' }).waitFor()

  const suche = { createdAt: { gte: vorher }, account: { email } }
  while ((await prisma.loginCode.count({ where: suche })) === 0) await new Promise((r) => setTimeout(r, 50))
  await setLoginCode(email, code)
  return code
}

/** Meldet sich mit Passwort und dem Code aus der App an, die der Account in den Testdaten hat */
export async function loginMitFaktor(page: Page, email: string, passwort = testPassword) {
  await loginMitPasswort(page, email, passwort)
  await page.getByRole('heading', { name: 'Code eingeben' }).waitFor()
  await codeEingeben(page, await appCode(email))
}

export async function codeEingeben(page: Page, code: string) {
  await page.getByLabel('Ziffer 1').click()
  await page.keyboard.type(code)
  await page.getByRole('button', { name: 'Anmelden', exact: true }).click()
}

export async function loginAs(page: Page, account: TestAccount) {
  const { email } = testAccounts[account]
  if (account === 'teilnehmer' || account === 'crew') await codeEingeben(page, await codeAnfordern(page, email))
  else await loginMitFaktor(page, email)
  await page.waitForURL((url) => !url.pathname.startsWith('/login'))
}
