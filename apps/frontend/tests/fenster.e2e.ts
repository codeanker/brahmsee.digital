import { expect, test } from '@playwright/test'

import { sessionFor } from './helpers/session'

test.use({ storageState: sessionFor('admin') })

test('Das Formular öffnet in der Mitte und lässt sich mit der Tastatur bedienen', async ({ page }) => {
  // Niedriges Fenster, damit der Inhalt scrollt
  await page.setViewportSize({ width: 1440, height: 420 })
  await page.goto('/verwaltung/orte/liste')
  const knopf = page.getByRole('link', { name: 'Ort anlegen' })
  await knopf.click()

  const dialog = page.getByRole('dialog', { name: 'Ort anlegen' })
  await expect(dialog.getByLabel('Name')).toBeFocused()
  const { x, width } = (await dialog.boundingBox())!
  expect({ x, width }).toEqual({ x: 470, width: 500 })

  // Kopf und Knöpfe bleiben stehen, nur der Inhalt scrollt
  await dialog.getByLabel('Land').scrollIntoViewIfNeeded()
  await expect(dialog.getByRole('heading')).toBeInViewport({ ratio: 1 })
  await expect(dialog.getByRole('button', { name: 'Speichern' })).toBeInViewport({ ratio: 1 })

  // Tab bleibt im Fenster
  for (let i = 0; i < 20; i++) {
    await page.keyboard.press('Tab')
    await expect(dialog.locator(':focus')).toHaveCount(1)
  }

  await dialog.getByRole('button', { name: 'Speichern' }).click()
  await expect(dialog.getByText('Das Feld Name ist ein Pflichtfeld')).toBeVisible()

  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await expect(knopf).toBeFocused()
})

test('Auswahllisten und Kalender liegen über dem Fenster, Escape schließt nur das oberste', async ({ page }) => {
  await page.goto('/verwaltung/berechtigungen/personen')
  await page.getByRole('button', { name: 'Rolle vergeben' }).click()
  const dialog = page.getByRole('dialog', { name: 'Rolle vergeben' })

  const auswahl = dialog.locator('button[aria-haspopup="listbox"]')
  await auswahl.click()
  // Der letzte Eintrag ragt unten über das Fenster hinaus und ist trotzdem erreichbar
  const letzte = dialog.getByRole('option').last()
  await letzte.scrollIntoViewIfNeeded()
  await expect(letzte).toBeInViewport({ ratio: 1 })
  await letzte.click({ trial: true })
  await page.keyboard.press('Escape')
  await expect(dialog.getByRole('listbox')).toBeHidden()
  await expect(auswahl).toBeFocused()
  await expect(dialog).toBeVisible()

  await dialog.getByLabel('Bis').click()
  const kalender = page.locator('.dp__menu')
  await kalender.getByRole('gridcell', { disabled: false }).last().click()
  await expect(kalender).toBeHidden()
  await expect(dialog.getByLabel('Bis')).not.toHaveValue('')

  await dialog.getByLabel('Bis').focus()
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
})
