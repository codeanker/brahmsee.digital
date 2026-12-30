import { randomUUID } from 'node:crypto'

import { beforeEach, describe, expect, it } from 'vitest'

import prisma from '../../prisma.js'
import { callerFor, createWorld, type World } from '../../test/fixtures.js'

type Caller = Awaited<ReturnType<typeof callerFor>>

let world: World
let leitung: Caller
let fremdeLeitung: Caller
let teilnehmer: Caller
let admin: Caller
let ohneLogin: Caller
let id: string

beforeEach(async () => {
  world = await createWorld()
  leitung = await callerFor(world.eigene.leitung)
  fremdeLeitung = await callerFor(world.fremde.leitung)
  teilnehmer = await callerFor(world.eigene.teilnehmer)
  admin = await callerFor(world.admin)
  ohneLogin = await callerFor()
  id = world.eigene.ausschreibung.id
})

describe('Seite veröffentlicht', () => {
  beforeEach(() => leitung.unterveranstaltung.marketingPatch({ id, data: { veroeffentlicht: false } }))

  it('sehen nur Verwaltende und wer einen offenen Anmeldelink hat', async () => {
    const token = randomUUID()
    await prisma.anmeldungLink.create({
      data: { unterveranstaltungId: id, accessToken: token, createdById: world.admin.id },
    })
    for (const caller of [ohneLogin, teilnehmer, fremdeLeitung]) {
      await expect(caller.unterveranstaltung.publicGet({ id })).rejects.toThrow()
      await expect(caller.unterveranstaltung.publicGet({ id, token: randomUUID() })).rejects.toThrow()
    }
    for (const caller of [leitung, admin]) {
      await expect(caller.unterveranstaltung.publicGet({ id })).resolves.toMatchObject({ id })
    }
    await expect(ohneLogin.unterveranstaltung.publicGet({ id, token })).resolves.toMatchObject({ id })

    await prisma.anmeldungLink.updateMany({ where: { accessToken: token }, data: { usedAt: new Date() } })
    await expect(ohneLogin.unterveranstaltung.publicGet({ id, token })).rejects.toThrow()
  })

  it('lässt ohne Anmeldelink keine Anmeldung zu', async () => {
    const anmelden = () =>
      ohneLogin.anmeldung.publicCreate({
        data: {
          unterveranstaltungId: id,
          gliederungId: world.eigene.gliederungId,
          firstname: 'Mika',
          lastname: 'Testkind',
          birthday: new Date('2013-03-03'),
          gender: 'UNSPECIFIED',
          email: 'mika@example.org',
          telefon: '000',
          address: { street: 'Testweg', streetNumber: '1', zip: '00000', city: 'Teststadt', country: 'DE' },
          essgewohnheit: 'VEGAN',
          nahrungsmittelIntoleranzen: [],
          notfallkontaktPersonen: [],
        } as never,
        customFieldValues: [],
      })
    await expect(anmelden()).rejects.toMatchObject({ code: 'FORBIDDEN' })
    await leitung.unterveranstaltung.marketingPatch({ id, data: { veroeffentlicht: true } })
    await expect(anmelden()).resolves.toBeDefined()
  })
})

describe('Marketingseite bearbeiten', () => {
  it('geht nur für die eigene Gliederung', async () => {
    const data = { heroTitle: 'Neu' }
    await expect(fremdeLeitung.unterveranstaltung.marketingGet({ id })).rejects.toMatchObject({ code: 'NOT_FOUND' })
    await expect(fremdeLeitung.unterveranstaltung.marketingPatch({ id, data })).rejects.toMatchObject({
      code: 'NOT_FOUND',
    })
    await expect(teilnehmer.unterveranstaltung.marketingPatch({ id, data })).rejects.toMatchObject({
      code: 'FORBIDDEN',
    })
    await leitung.unterveranstaltung.marketingPatch({ id, data })
    expect((await admin.unterveranstaltung.marketingGet({ id })).landingSettings?.heroTitle).toBe('Neu')
  })

  it('ersetzt Gründe und Bilder in der angegebenen Reihenfolge und lässt andere Texte stehen', async () => {
    const bilder = await Promise.all(
      ['a', 'b', 'c'].map(async (name) => {
        const { id: fileId } = await prisma.file.create({
          data: {
            provider: 'LOCAL',
            key: randomUUID(),
            mimetype: 'image/png',
            size: 1,
            uploaded: true,
            uploadedById: world.eigene.leitung.id,
          },
        })
        return { fileId, name }
      })
    )
    const [a, b, c] = bilder as [(typeof bilder)[0], (typeof bilder)[0], (typeof bilder)[0]]
    const gruende = ['Wasser', 'Leute'].map((title) => ({ title, content: '' }))
    const stand = async () => {
      const { landingSettings, heroImages } = await leitung.unterveranstaltung.marketingGet({ id })
      return {
        titel: landingSettings?.heroTitle,
        gruende: landingSettings?.miscellaneousItems.map(({ title }) => title),
        bilder: heroImages.map(({ name }) => name),
      }
    }

    await leitung.unterveranstaltung.marketingPatch({ id, data: { gruende, bilder: [a, b] } })
    expect(await stand()).toEqual({ titel: 'Titel', gruende: ['Wasser', 'Leute'], bilder: ['a', 'b'] })

    await leitung.unterveranstaltung.marketingPatch({ id, data: { gruende: gruende.reverse(), bilder: [c, a] } })
    expect(await stand()).toEqual({ titel: 'Titel', gruende: ['Leute', 'Wasser'], bilder: ['c', 'a'] })
  })

  it('nimmt für Links nur Webadressen', async () => {
    const patch = (instagramUrl: string) => leitung.unterveranstaltung.marketingPatch({ id, data: { instagramUrl } })
    await expect(patch('javascript:alert(1)')).rejects.toMatchObject({ code: 'BAD_REQUEST' })
    await patch('https://example.org/bilder')
  })
})

describe('Reihenfolge der Fragen', () => {
  it('gilt auch auf der Seite und nur für die eigene Ausschreibung', async () => {
    await prisma.faq.deleteMany({ where: { category: { unterveranstaltungId: id } } })
    for (const [question, category] of [
      ['Wo?', 'Vor Ort'],
      ['Wann?', 'Anreise'],
    ] as const) {
      await leitung.faq.create({ unterveranstaltungId: id, faq: { question, answer: '', category } })
    }
    const fragen = Object.values(await leitung.faq.list({ unterveranstaltungId: id })).flat()
    expect(fragen.map(({ question }) => question)).toEqual(['Wo?', 'Wann?'])

    const ids = fragen.map((frage) => frage.id).reverse()
    await expect(fremdeLeitung.faq.order({ unterveranstaltungId: id, ids })).rejects.toMatchObject({
      code: 'NOT_FOUND',
    })
    await expect(
      fremdeLeitung.faq.order({ unterveranstaltungId: world.fremde.ausschreibung.id, ids })
    ).rejects.toMatchObject({ code: 'BAD_REQUEST' })
    await leitung.faq.order({ unterveranstaltungId: id, ids })
    expect(Object.keys((await ohneLogin.unterveranstaltung.publicGet({ id })).faqs)).toEqual(['Anreise', 'Vor Ort'])
  })
})

describe('Liste der Ausschreibungen', () => {
  it('sortiert nach Belegung und offenen Anmeldungen', async () => {
    const { eigene, fremde, veranstaltung } = world
    await prisma.anmeldung.update({ where: { id: fremde.anmeldung.id }, data: { status: 'BESTAETIGT' } })
    await prisma.anmeldung.update({ where: { id: eigene.anmeldung.id }, data: { status: 'OFFEN' } })
    const ids = async (sortierung: 'belegung' | 'offen', desc: boolean, pageIndex = 0) => {
      const { data } = await admin.unterveranstaltung.list({
        mode: { mode: 'veranstaltung', veranstaltungId: veranstaltung.id },
        table: { orderBy: [{ id: sortierung, desc }], pagination: { pageIndex, pageSize: 1 } },
      })
      return data.map((ausschreibung) => ausschreibung.id)
    }
    expect(await ids('belegung', true)).toEqual([fremde.ausschreibung.id])
    expect(await ids('belegung', true, 1)).toEqual([eigene.ausschreibung.id])
    expect(await ids('offen', true)).toEqual([eigene.ausschreibung.id])
  })
})
