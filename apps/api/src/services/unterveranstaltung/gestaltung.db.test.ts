import type { VeranstaltungArt } from '@prisma/client'
import { beforeEach, describe, expect, it } from 'vitest'

import prisma from '../../prisma.js'
import { callerFor, createVeranstaltung, createWorld, type World } from '../../test/fixtures.js'

type Caller = Awaited<ReturnType<typeof callerFor>>

let world: World
let leitung: Caller
let admin: Caller
let ohneLogin: Caller
let id: string

beforeEach(async () => {
  world = await createWorld()
  leitung = await callerFor(world.eigene.leitung)
  admin = await callerFor(world.admin)
  ohneLogin = await callerFor()
  id = world.eigene.ausschreibung.id
})

const gestaltung = async () => (await ohneLogin.unterveranstaltung.publicGet({ id })).gestaltung
const veranstaltungAendern = (data: Parameters<Caller['veranstaltung']['verwaltungPatch']>[0]['data']) =>
  admin.veranstaltung.verwaltungPatch({ id: world.veranstaltung.id, data })

describe('Gestaltung der Marketingseite', () => {
  it.each<[VeranstaltungArt, string, string]>([
    ['KINDER_FAMILIEN', 'WALD', 'ZELTLAGER'],
    ['JUGEND', 'ABEND', 'FEST'],
    ['CREW', 'HERBST', 'ZELTLAGER'],
    ['LEHRGANG', 'HERBST', 'HAUS'],
    ['VERBAND', 'KUESTE', 'HAUS'],
    ['SONSTIGE', 'KUESTE', 'WASSER'],
  ])('richtet sich ohne Auswahl nach der Art %s', async (art, farbwelt, zeichnung) => {
    await veranstaltungAendern({ art })
    expect(await gestaltung()).toEqual({ seitenstil: 'GEZEICHNET', farbwelt, zeichnung })
  })

  it('nimmt je Feld die Seite, dann die Veranstaltung, dann die Art', async () => {
    await veranstaltungAendern({ art: 'JUGEND', farbwelt: 'KUESTE', seitenstil: 'SCHLICHT' })
    expect(await gestaltung()).toEqual({ seitenstil: 'SCHLICHT', farbwelt: 'KUESTE', zeichnung: 'FEST' })

    await leitung.unterveranstaltung.marketingPatch({ id, data: { farbwelt: 'WINTER', zeichnung: 'HAUS' } })
    expect(await gestaltung()).toEqual({ seitenstil: 'SCHLICHT', farbwelt: 'WINTER', zeichnung: 'HAUS' })

    // Zum Bearbeiten kommen eigene Werte und Vorgabe dazu
    const seite = await leitung.unterveranstaltung.marketingGet({ id })
    expect(seite.landingSettings).toMatchObject({ seitenstil: null, farbwelt: 'WINTER', zeichnung: 'HAUS' })
    expect(seite.gestaltungVorgabe).toEqual({ seitenstil: 'SCHLICHT', farbwelt: 'KUESTE', zeichnung: 'FEST' })

    await leitung.unterveranstaltung.marketingPatch({
      id,
      data: { seitenstil: null, farbwelt: null, zeichnung: null },
    })
    expect(await gestaltung()).toEqual({ seitenstil: 'SCHLICHT', farbwelt: 'KUESTE', zeichnung: 'FEST' })

    await veranstaltungAendern({ seitenstil: null, farbwelt: null })
    expect(await gestaltung()).toEqual({ seitenstil: 'GEZEICHNET', farbwelt: 'ABEND', zeichnung: 'FEST' })
  })

  it('zeigt der Crew ohne Auswahl Herbst und Zeltlager', async () => {
    await prisma.unterveranstaltung.update({ where: { id }, data: { type: 'CREW' } })
    await veranstaltungAendern({ art: 'JUGEND' })
    expect(await gestaltung()).toEqual({ seitenstil: 'GEZEICHNET', farbwelt: 'HERBST', zeichnung: 'ZELTLAGER' })
    await veranstaltungAendern({ farbwelt: 'WALD' })
    expect((await gestaltung()).farbwelt).toBe('WALD')
  })

  it('gilt auch auf der Programmseite und beim Anlegen einer Ausschreibung', async () => {
    const veranstaltungId = (await createVeranstaltung()).id
    await admin.veranstaltung.verwaltungPatch({ id: veranstaltungId, data: { art: 'LEHRGANG', farbwelt: 'WINTER' } })
    const erwartet = { seitenstil: 'GEZEICHNET', farbwelt: 'WINTER', zeichnung: 'HAUS' }
    expect((await leitung.unterveranstaltung.vorlage({ veranstaltungId })).gestaltung).toEqual(erwartet)

    const { publicReadToken } = await admin.veranstaltung.verwaltungGet({ id: veranstaltungId })
    const programm = await ohneLogin.veranstaltung.publicGet(publicReadToken!)
    expect(programm.gestaltung).toEqual(erwartet)
  })

  it('ändern nur die eigene Gliederung und die Verwaltung', async () => {
    const fremdeLeitung = await callerFor(world.fremde.leitung)
    await expect(
      fremdeLeitung.unterveranstaltung.marketingPatch({ id, data: { farbwelt: 'WINTER' } })
    ).rejects.toMatchObject({ code: 'NOT_FOUND' })
    await expect(
      leitung.veranstaltung.verwaltungPatch({ id: world.veranstaltung.id, data: { farbwelt: 'WINTER' } })
    ).rejects.toMatchObject({ code: 'FORBIDDEN' })
  })
})

describe('Zeichnungen der Gründe', () => {
  const grund = (title: string, zeichnung?: 'BUS') => ({ title, content: '', zeichnung })
  const zeichnungen = async () =>
    (await ohneLogin.unterveranstaltung.publicGet({ id })).gruende.map(({ zeichnung }) => zeichnung)

  it('passen ohne Auswahl zur Zeichnung der Seite', async () => {
    const gruende = [grund('Eins'), grund('Zwei'), grund('Drei', 'BUS'), grund('Vier')]
    await leitung.unterveranstaltung.marketingPatch({ id, data: { zeichnung: 'HAUS', gruende } })
    expect(await zeichnungen()).toEqual(['LERNEN', 'GRUPPE', 'BUS', 'LERNEN'])
    await leitung.unterveranstaltung.marketingPatch({ id, data: { zeichnung: 'FEST' } })
    expect(await zeichnungen()).toEqual(['MUSIK', 'GRUPPE', 'BUS', 'MUSIK'])
  })

  it('übernimmt eine neue Seite, Stil, Farbwelt und Zeichnung der Seite nicht', async () => {
    await leitung.unterveranstaltung.marketingPatch({
      id,
      data: {
        seitenstil: 'SCHLICHT',
        farbwelt: 'WINTER',
        zeichnung: 'HAUS',
        miscellaneousTitle: 'Drei Gründe für den See',
        miscellaneousSubtitle: 'Das sagen die Kinder.',
        gruende: [grund('Mit dem Bus', 'BUS')],
      },
    })
    const neue = await createVeranstaltung()
    const { meldebeginn, meldeschluss } = await prisma.veranstaltung.findUniqueOrThrow({ where: { id: neue.id } })
    const { id: neueId } = await leitung.unterveranstaltung.gliederungCreate({
      data: { veranstaltungId: neue.id, meldebeginn, meldeschluss, maxTeilnehmende: 20, teilnahmegebuehr: 0 },
    })
    const seite = await leitung.unterveranstaltung.marketingGet({ id: neueId })
    expect(seite.landingSettings).toMatchObject({
      seitenstil: null,
      farbwelt: null,
      zeichnung: null,
      miscellaneousTitle: 'Drei Gründe für den See',
      miscellaneousSubtitle: 'Das sagen die Kinder.',
      miscellaneousItems: [{ title: 'Mit dem Bus', zeichnung: 'BUS' }],
    })
  })

  it('lassen sich ausblenden, ohne dass die Texte verloren gehen', async () => {
    const data = { gruende: [grund('Eins')], miscellaneousVisible: false }
    await leitung.unterveranstaltung.marketingPatch({ id, data })
    const { landingSettings } = await leitung.unterveranstaltung.marketingGet({ id })
    expect(landingSettings?.miscellaneousVisible).toBe(false)
    expect(landingSettings?.miscellaneousItems).toHaveLength(1)
  })
})
