import { beforeEach, describe, expect, it, vi } from 'vitest'

import prisma from '../../prisma.js'
import {
  callerFor,
  createAccount,
  createAnmeldung,
  createUnterveranstaltung,
  createVeranstaltung,
  createWorld,
  day,
  type World,
} from '../../test/fixtures.js'
import { sendMail } from '../../util/mail.js'
import { hashLoginCode } from '../../authentication.js'

type Caller = Awaited<ReturnType<typeof callerFor>>

let world: World
let teilnehmer: Caller
let fremd: Caller

beforeEach(async () => {
  world = await createWorld()
  teilnehmer = await callerFor(world.eigene.teilnehmer)
  fremd = await callerFor(world.fremde.teilnehmer)
})

const kind = { firstname: 'Bo', lastname: 'Testkind', birthday: new Date('2016-02-03'), gender: 'FEMALE' } as const

describe('Tickets', () => {
  it('zeigen nur die eigenen Anmeldungen, vergangene zuletzt', async () => {
    const { eigene, veranstaltung } = world
    const [alt, spaeter] = [await createVeranstaltung(), await createVeranstaltung()]
    await prisma.veranstaltung.update({
      where: { id: alt.id },
      data: { beginn: new Date(Date.now() - 30 * day), ende: new Date(Date.now() - 27 * day) },
    })
    await prisma.veranstaltung.update({
      where: { id: spaeter.id },
      data: { beginn: new Date(Date.now() + 90 * day), ende: new Date(Date.now() + 93 * day) },
    })
    for (const { id } of [alt, spaeter]) {
      const ausschreibung = await createUnterveranstaltung(id, eigene.gliederungId)
      await createAnmeldung(ausschreibung.id, eigene.gliederungId, eigene.teilnehmer.id)
    }

    const { tickets } = await teilnehmer.anmeldung.tickets()
    expect(tickets.map((t) => t.veranstaltung.id)).toEqual([veranstaltung.id, spaeter.id, alt.id])
    expect(tickets.map((t) => t.vergangen)).toEqual([false, false, true])
  })

  it('nennen weitere Veranstaltungen der eigenen Gliederung, aber keine Entwürfe', async () => {
    const { eigene, fremde } = world
    const [sichtbar, entwurf, andere] = [
      await createVeranstaltung(),
      await createVeranstaltung(),
      await createVeranstaltung(),
    ]
    await prisma.veranstaltung.update({ where: { id: entwurf.id }, data: { entwurf: true } })
    await createUnterveranstaltung(sichtbar.id, eigene.gliederungId)
    await createUnterveranstaltung(entwurf.id, eigene.gliederungId)
    await createUnterveranstaltung(andere.id, fremde.gliederungId)

    const { weitere } = await teilnehmer.anmeldung.tickets()
    expect(weitere.map((w) => w.veranstaltung.name)).toEqual([sichtbar.name])
  })

  it('zeigen der Verwaltung nicht die Anmeldungen, über die sie entscheidet', async () => {
    const leitung = await callerFor(world.eigene.leitung)
    expect((await leitung.anmeldung.tickets()).tickets).toEqual([])
    const { id } = await createAnmeldung(world.eigene.ausschreibung.id, world.eigene.gliederungId, world.eigene.leitung.id)
    expect((await leitung.anmeldung.tickets()).tickets.map((t) => t.id)).toEqual([id])
  })

  it('gibt es nur mit Login', async () => {
    await expect((await callerFor()).anmeldung.tickets()).rejects.toMatchObject({ code: 'FORBIDDEN' })
  })
})

describe('Eigene Anmeldung', () => {
  const status = async (id: string) => (await prisma.anmeldung.findUniqueOrThrow({ where: { id } })).status

  it('lässt sich mit E-Mail absagen, danach ist sie gesperrt', async () => {
    const anmeldungId = world.eigene.anmeldung.id
    vi.mocked(sendMail).mockClear()
    await teilnehmer.anmeldung.teilnehmerStorno({ anmeldungId })
    expect(await status(anmeldungId)).toBe('STORNIERT')
    expect(sendMail).toHaveBeenCalledTimes(1)

    await expect(teilnehmer.anmeldung.teilnehmerStorno({ anmeldungId })).rejects.toMatchObject({ code: 'BAD_REQUEST' })
    await expect(teilnehmer.anmeldung.bemerkungPatch({ anmeldungId, comment: 'Neu' })).rejects.toMatchObject({
      code: 'BAD_REQUEST',
    })
  })

  it('ändern und absagen dürfen andere nicht', async () => {
    const anmeldungId = world.eigene.anmeldung.id
    await expect(fremd.anmeldung.teilnehmerStorno({ anmeldungId })).rejects.toMatchObject({ code: 'NOT_FOUND' })
    await expect(fremd.anmeldung.bemerkungPatch({ anmeldungId, comment: 'x' })).rejects.toMatchObject({
      code: 'NOT_FOUND',
    })
    expect(await status(anmeldungId)).toBe('OFFEN')
  })

  it('ändert sich nicht mehr, sobald die Veranstaltung läuft', async () => {
    await prisma.veranstaltung.update({ where: { id: world.veranstaltung.id }, data: { beginn: new Date() } })
    const anmeldungId = world.eigene.anmeldung.id
    await expect(teilnehmer.anmeldung.teilnehmerStorno({ anmeldungId })).rejects.toMatchObject({ code: 'BAD_REQUEST' })
  })

  it('bekommt eine neue Bemerkung', async () => {
    const anmeldungId = world.eigene.anmeldung.id
    await teilnehmer.anmeldung.bemerkungPatch({ anmeldungId, comment: ' Kommt später ' })
    expect((await teilnehmer.anmeldung.tickets()).tickets[0]?.comment).toBe('Kommt später')
  })
})

describe('Personen im Profil', () => {
  it('sieht und pflegt nur, wer sie angelegt hat', async () => {
    const { id } = await teilnehmer.person.eigeneCreate(kind)
    expect((await teilnehmer.person.eigeneList()).map((p) => p.id)).toEqual(
      expect.arrayContaining([id, world.eigene.anmeldung.personId, world.eigene.teilnehmer.personId])
    )
    expect((await fremd.person.eigeneList()).map((p) => p.id)).not.toContain(id)

    await teilnehmer.person.patch({ id, data: { essgewohnheit: 'VEGAN' } })
    await expect(fremd.person.patch({ id, data: { essgewohnheit: 'OMNIVOR' } })).rejects.toMatchObject({
      code: 'NOT_FOUND',
    })
    await expect(fremd.person.eigeneRemove({ id })).rejects.toMatchObject({ code: 'NOT_FOUND' })
    await teilnehmer.person.eigeneRemove({ id })
    expect(await prisma.person.count({ where: { id } })).toBe(0)
  })

  it('lassen sich mit Anmeldung oder als eigene Person nicht löschen', async () => {
    for (const id of [world.eigene.anmeldung.personId, world.eigene.teilnehmer.personId]) {
      await prisma.person.update({ where: { id }, data: { verwaltetVonId: world.eigene.teilnehmer.id } })
      await expect(teilnehmer.person.eigeneRemove({ id })).rejects.toMatchObject({ code: 'NOT_FOUND' })
    }
  })
})

describe('Konto', () => {
  const setzeCode = async (accountId: string, code: string) => {
    const { id } = await prisma.loginCode.findFirstOrThrow({ where: { accountId }, orderBy: { createdAt: 'desc' } })
    await prisma.loginCode.update({ where: { id }, data: { hash: hashLoginCode(accountId, code) } })
  }

  it('wechselt die E-Mail-Adresse erst mit dem Code aus dem neuen Postfach', async () => {
    const { id, email: alt } = world.eigene.teilnehmer
    const email = 'neu@example.org'
    await teilnehmer.account.emailCodeAnfordern({ email })
    await setzeCode(id, '123456')
    const oeffentlich = await callerFor()

    // Der Code gehört zur neuen Adresse, anmelden kann sich damit niemand
    await expect(
      oeffentlich.authentication.codeEinloesen({ email: alt, code: '123456', angemeldetBleiben: false })
    ).rejects.toMatchObject({ code: 'UNAUTHORIZED' })
    await expect(teilnehmer.account.emailAendern({ email, code: '000000' })).rejects.toMatchObject({
      code: 'BAD_REQUEST',
    })
    await expect(teilnehmer.account.emailAendern({ email: 'andere@example.org', code: '123456' })).rejects.toMatchObject(
      { code: 'BAD_REQUEST' }
    )

    vi.mocked(sendMail).mockClear()
    await teilnehmer.account.emailAendern({ email, code: '123456' })
    expect(await prisma.account.findUnique({ where: { id }, include: { person: true } })).toMatchObject({
      email,
      person: { email },
    })
    expect(sendMail).toHaveBeenCalledWith(expect.objectContaining({ to: alt }))
  })

  it('verrät nicht, dass es zur neuen Adresse schon ein Konto gibt', async () => {
    vi.mocked(sendMail).mockClear()
    await teilnehmer.account.emailCodeAnfordern({ email: world.fremde.teilnehmer.email })
    expect(sendMail).not.toHaveBeenCalled()
    expect(await prisma.loginCode.count({ where: { accountId: world.eigene.teilnehmer.id } })).toBe(0)
  })

  it('ein Code für den Login ändert keine Adresse', async () => {
    const { id, email } = world.eigene.teilnehmer
    await prisma.loginCode.create({
      data: { accountId: id, hash: hashLoginCode(id, '123456'), expiresAt: new Date(Date.now() + day) },
    })
    await expect(
      teilnehmer.account.emailAendern({ email: 'neu@example.org', code: '123456' })
    ).rejects.toMatchObject({ code: 'BAD_REQUEST' })
    expect(await prisma.account.count({ where: { id, email } })).toBe(1)
  })

  it('löschen lässt Anmeldungen stehen und entfernt alles andere', async () => {
    const { id: accountId, personId } = world.eigene.teilnehmer
    const { id } = await teilnehmer.person.eigeneCreate(kind)
    await teilnehmer.account.loeschen()

    expect(await prisma.account.count({ where: { id: accountId } })).toBe(0)
    expect(await prisma.person.count({ where: { id: { in: [id, personId] } } })).toBe(0)
    expect(await prisma.anmeldung.findUnique({ where: { id: world.eigene.anmeldung.id } })).toMatchObject({
      accountId: null,
      status: 'OFFEN',
    })
  })

  it('löschen und ändern gelten nicht für die Verwaltung', async () => {
    const leitung = await callerFor(await createAccount('GLIEDERUNG_ADMIN', { gliederungId: world.eigene.gliederungId }))
    await expect(leitung.account.loeschen()).rejects.toMatchObject({ code: 'FORBIDDEN' })
    await expect(leitung.account.emailCodeAnfordern({ email: 'neu@example.org' })).rejects.toMatchObject({
      code: 'FORBIDDEN',
    })
  })
})
