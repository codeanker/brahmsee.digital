import { expect, test } from '@playwright/test'

import { prisma } from '@codeanker/api/test'
import { dayjs } from '@codeanker/helpers'

import { kindAusfuellen, notfallkontaktAusfuellen, verbindlichAnmelden } from './helpers/anmeldung'
import { eigeneAusschreibung, loginAlsFamilie } from './helpers/familie'

test.describe('Öffentliche Anmeldung', () => {
  test('Ein Kind ohne Konto in vier Schritten anmelden', async ({ page }) => {
    const { id, veranstaltung } = await eigeneAusschreibung('schritte')
    await prisma.customField.create({
      data: {
        name: 'Schwimmabzeichen',
        type: 'BASIC_SELECT',
        required: true,
        options: ['Bronze', 'Silber'],
        positions: ['PUBLIC_ANMELDUNG'],
        unterveranstaltungId: id,
      },
    })
    await page.goto(`/ausschreibung/${id}`)
    await page
      .getByRole('link', { name: /Anmelden/ })
      .first()
      .click()
    await expect(page).toHaveURL(new RegExp(`/ausschreibung/${id}/anmeldung`))

    // Ohne Angaben geht es nicht weiter
    await page.getByRole('button', { name: 'Weiter zur Verpflegung' }).click()
    await expect(page.getByText('Das Feld Vorname ist ein Pflichtfeld')).toBeVisible()
    await kindAusfuellen(page, { vorname: 'Nina', email: 'nora@e2e.example.org' })

    await page.getByRole('radio', { name: 'Vegetarisch' }).check()
    await page.getByRole('button', { name: 'Laktose' }).click()

    // Zurück und Neuladen behalten die Angaben
    await page.goBack()
    await expect(page.getByLabel('Vorname')).toHaveValue('Nina')
    await page.goForward()
    await page.reload()
    await expect(page.getByRole('radio', { name: 'Vegetarisch' })).toBeChecked()

    await page.getByRole('button', { name: 'Weiter zu Notfallkontakten' }).click()
    await notfallkontaktAusfuellen(page)
    await page.getByRole('button', { name: 'Weiter zum Prüfen' }).click()
    await expect(page.getByText('Das Feld Schwimmabzeichen ist ein Pflichtfeld')).toBeVisible()
    await page.getByRole('button', { name: /Schwimmabzeichen/ }).click()
    await page.getByRole('option', { name: 'Bronze' }).click()
    await page.getByRole('button', { name: 'Weiter zum Prüfen' }).click()

    await expect(page.getByRole('region', { name: 'Kind', exact: true })).toContainText(
      'Seestraße 12, 24340 Eckernförde'
    )
    await expect(page.getByRole('region', { name: 'Verpflegung' })).toContainText('Laktose')
    await expect(page.getByRole('region', { name: 'Fragen der Gliederung' })).toContainText('Bronze')
    await verbindlichAnmelden(page)

    await expect(page.getByRole('heading', { name: 'Nina ist angemeldet' })).toBeVisible()
    await expect(page.getByText('nora@e2e.example.org')).toBeVisible()
    const { person, status } = await prisma.anmeldung.findFirstOrThrow({
      where: { unterveranstaltungId: id },
      include: { person: { include: { notfallkontakte: true } } },
    })
    expect(status).toBe('OFFEN')
    expect(person).toMatchObject({ firstname: 'Nina', essgewohnheit: 'VEGETARISCH' })
    expect(person.notfallkontakte).toHaveLength(1)

    // Beim nächsten Kind steht die Familie schon da
    await page.getByRole('link', { name: 'Weiteres Kind anmelden' }).click()
    await expect(page.getByLabel('Vorname')).toHaveValue('')
    await expect(page.getByLabel('Nachname')).toHaveValue('Neumann')
    await expect(page.getByText(veranstaltung).first()).toBeVisible()
  })

  test('Mit Konto eine Person aus dem Profil anmelden', async ({ page }) => {
    const { nele, veranstaltung } = await loginAlsFamilie(page, 'profilanmeldung')
    const { id } = await eigeneAusschreibung('profilanmeldung-2')
    await page.goto(`/ausschreibung/${id}/anmeldung`)
    await page.getByRole('button', { name: 'Nele' }).click()
    await expect(page.getByLabel('Vorname')).toHaveValue('Nele')

    // Für die Veranstaltung, zu der Nele schon fährt, steht sie nicht zur Wahl
    await page.goto(`/ausschreibung/${nele.unterveranstaltungId}/anmeldung`)
    await expect(page.getByText(veranstaltung).first()).toBeVisible()
    await expect(page.getByRole('button', { name: 'Nele, schon angemeldet' })).toBeDisabled()
  })

  test('Vor Meldebeginn und nach Meldeschluss gibt es kein Formular', async ({ page }) => {
    const spaeter = await eigeneAusschreibung('spaeter', { meldebeginn: dayjs().add(1, 'day').toDate() })
    const vorbei = await eigeneAusschreibung('vorbei', { meldeschluss: dayjs().subtract(1, 'day').toDate() })
    for (const { id, veranstaltung } of [spaeter, vorbei]) {
      await page.goto(`/ausschreibung/${id}/anmeldung`)
      await expect(page.getByText(veranstaltung).first()).toBeVisible()
      await expect(page.getByLabel('Vorname')).toHaveCount(0)
    }
  })

  test('Marketingseite, Programm und Datenschutz ohne Login', async ({ page }) => {
    const { id, veranstaltung } = await eigeneAusschreibung('marketing')
    await prisma.unterveranstaltungLandingSettings.create({
      data: {
        unterveranstaltungId: id,
        heroTitle: 'Vier Tage am See',
        heroSubtitle: 'Komm mit',
        eventDetailsTitle: 'Darum geht es',
        eventDetailsContent: '<p>Baden und zelten</p><img src="x" onerror="document.title=\'kaputt\'">',
        miscellaneousVisible: true,
        miscellaneousItems: { create: { title: 'Direkt am Wasser', content: 'Kurze Wege' } },
        // Nur Webadressen werden verlinkt
        instagramUrl: 'javascript:alert(1)',
      },
    })
    await page.goto(`/ausschreibung/${id}`)
    await expect(page.getByRole('heading', { name: 'Vier Tage am See', level: 1 })).toBeVisible()
    await expect(page.getByText('Baden und zelten')).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Direkt am Wasser' })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Instagram' })).toHaveCount(0)
    await expect(page).not.toHaveTitle('kaputt')

    const { publicReadToken } = await prisma.veranstaltung.findFirstOrThrow({ where: { name: veranstaltung } })
    await page.goto(`/veranstaltung/${publicReadToken}`)
    await expect(page.getByRole('cell', { name: 'Nachtwanderung' })).toBeVisible()

    await page.goto('/public/datenschutz')
    await page.getByRole('navigation', { name: 'Abschnitte' }).getByRole('link', { name: 'Deine Rechte' }).click()
    await expect(page.getByRole('heading', { name: 'Deine Rechte' })).toBeInViewport()
  })
})
