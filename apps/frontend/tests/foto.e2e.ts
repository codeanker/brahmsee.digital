import { expect, test } from '@playwright/test'

import { prisma } from '@codeanker/api/test'

import { kindAusfuellen, notfallkontaktAusfuellen, verbindlichAnmelden } from './helpers/anmeldung'
import { eigeneAusschreibung } from './helpers/familie'
import { codeAnfordern, codeEingeben, sessionFor } from './helpers/session'

for (const fotoAbfragen of [true, false]) {
  test(`Anmelden bei einer Veranstaltung ${fotoAbfragen ? 'mit' : 'ohne'} Foto`, async ({ page, browser }) => {
    const name = fotoAbfragen ? 'mit-foto' : 'ohne-foto'
    const email = `${name}@e2e.example.org`
    const mal = fotoAbfragen ? 1 : 0
    const { id } = await eigeneAusschreibung(name, { fotoAbfragen })

    await page.goto(`/ausschreibung/${id}/anmeldung`)
    await kindAusfuellen(page, { vorname: 'Nina', email })
    await page.getByRole('radio', { name: 'Vegetarisch' }).check()
    await page.getByRole('button', { name: 'Weiter zu Notfallkontakten' }).click()
    await notfallkontaktAusfuellen(page)
    await page.getByRole('button', { name: 'Weiter zum Prüfen' }).click()
    await verbindlichAnmelden(page)

    await expect(page.getByRole('heading', { name: 'Nina ist angemeldet' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Ein Foto fehlt noch' })).toHaveCount(mal)
    await expect(page.getByText(/Foto/)).toHaveCount(fotoAbfragen ? 3 : 0)

    // Der Link aus einer E-Mail, ohne eben angemeldet zu sein
    const link = page.url()
    const { id: anmeldungId, unterveranstaltung } = await prisma.anmeldung.findFirstOrThrow({
      where: { unterveranstaltungId: id },
      select: { id: true, unterveranstaltung: { select: { veranstaltungId: true } } },
    })
    const spaeter = await browser.newPage()
    await spaeter.goto(link)
    await expect(spaeter.getByRole('heading', { name: fotoAbfragen ? 'Foto von Nina' : 'Kein Foto nötig' })).toBeVisible()
    await expect(spaeter.getByText('Für diese Veranstaltung brauchst du kein Foto.')).toHaveCount(1 - mal)
    await expect(spaeter.getByRole('button', { name: 'Foto auswählen' })).toHaveCount(mal)
    await spaeter.close()

    // Dieselbe Anmeldung im Konto, das dabei entstanden ist
    await codeEingeben(page, await codeAnfordern(page, email))
    await page.waitForURL(/\/start$/)
    await expect(page.getByRole('link', { name: /Nina/ }).first()).toBeVisible()
    await expect(page.getByText('Foto von Nina hochladen')).toHaveCount(mal)

    await page.goto(`/tickets/${anmeldungId}`)
    await expect(page.getByText('Nina').first()).toBeVisible()
    await expect(page.getByText(/Foto/)).toHaveCount(0)

    await page.goto('/profil')
    await expect(page.getByRole('heading', { name: 'Nina Neumann' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Foto hochladen' })).toHaveCount(mal)

    // Und in der Verwaltung
    const verwaltung = await browser.newContext({ storageState: sessionFor('admin') })
    const seite = await verwaltung.newPage()
    const bereich = `/verwaltung/veranstaltung/${unterveranstaltung.veranstaltungId}`
    await seite.goto(`${bereich}/anmeldungen/${anmeldungId}`)
    await expect(seite.getByRole('heading', { name: 'Nina Neumann', level: 1 })).toBeVisible()
    await expect(seite.getByText('Foto fehlt', { exact: true })).toHaveCount(mal)
    await expect(seite.getByRole('heading', { name: 'Foto', exact: true })).toHaveCount(mal)

    // Ein alter Link filtert noch nach dem Foto
    await seite.goto(`${bereich}/anmeldungen?foto=fehlt`)
    await expect(seite.getByRole('row', { name: /Nina Neumann/ })).toBeVisible()
    await expect(seite.getByRole('columnheader', { name: 'Foto' })).toHaveCount(mal)
    await expect(seite.getByRole('button', { name: 'Nach Foto filtern' })).toHaveCount(mal)
    await seite.setViewportSize({ width: 390, height: 844 })
    await expect(seite.getByRole('button', { name: 'Nina Neumann' })).toBeVisible()
    await expect(seite.getByText('Foto fehlt')).toHaveCount(mal)

    await seite.setViewportSize({ width: 1440, height: 900 })
    await seite.goto(bereich)
    await expect(seite.getByText('Bis Meldeschluss')).toBeVisible()
    await expect(seite.getByText('Fotos fehlen')).toHaveCount(mal)
    await expect(seite.getByText('1 Foto fehlt')).toHaveCount(mal)
    await seite.goto(`${bereich}/exporte`)
    await expect(seite.getByText('Teilnehmendenliste', { exact: true }).first()).toBeVisible()
    await expect(seite.getByText('Fotos, gruppiert')).toHaveCount(mal)
    await verwaltung.close()
  })
}

test.describe('Foto in der Verwaltung', () => {
  test.use({ storageState: sessionFor('admin') })

  test('Schalter in den Einstellungen und die automatische E-Mail dazu', async ({ page }) => {
    const { id } = await eigeneAusschreibung('schalter')
    const { veranstaltungId } = await prisma.unterveranstaltung.findUniqueOrThrow({ where: { id } })
    const bereich = `/verwaltung/veranstaltung/${veranstaltungId}`

    await page.goto(`${bereich}/e-mails/automatisch`)
    await expect(page.getByText('Foto wird nicht abgefragt')).toBeVisible()
    await expect(page.getByRole('switch', { name: 'E-Mail „Foto fehlt“ senden' })).toBeDisabled()

    await page.goto(`${bereich}/einstellungen`)
    const schalter = page.getByRole('switch', { name: 'Foto abfragen' })
    await expect(schalter).not.toBeChecked()
    await schalter.click()
    await page.getByRole('button', { name: 'Speichern' }).click()
    await expect
      .poll(() => prisma.veranstaltung.findUniqueOrThrow({ where: { id: veranstaltungId } }).then((v) => v.fotoAbfragen))
      .toBe(true)

    await page.goto(`${bereich}/e-mails/automatisch`)
    await expect(page.getByRole('switch', { name: 'E-Mail „Foto fehlt“ senden' })).toBeEnabled()
  })
})
