import { beforeEach, describe, expect, it, vi } from 'vitest'

import { meilisearchClient } from '../meilisearch/index.js'
import prisma from '../prisma.js'
import { sendMail } from '../util/mail.js'
import {
  callerFor,
  createAccount,
  createAnmeldung,
  createUnterveranstaltung,
  createVeranstaltung,
  createWorld,
  day,
  type World,
} from '../test/fixtures.js'

type Caller = Awaited<ReturnType<typeof callerFor>>

let world: World
let leitung: Caller
let fremdeLeitung: Caller
let unbestaetigt: Caller
let teilnehmer: Caller
let fremderTeilnehmer: Caller
let admin: Caller
let ohneLogin: Caller

beforeEach(async () => {
  world = await createWorld()
  leitung = await callerFor(world.eigene.leitung)
  fremdeLeitung = await callerFor(world.fremde.leitung)
  unbestaetigt = await callerFor(world.unbestaetigt)
  teilnehmer = await callerFor(world.eigene.teilnehmer)
  fremderTeilnehmer = await callerFor(world.fremde.teilnehmer)
  admin = await callerFor(world.admin)
  ohneLogin = await callerFor()
})

const ids = (list: { id: string }[]) => list.map(({ id }) => id).sort()

describe('Anmeldungen ansehen', () => {
  const list = async (caller: Caller, scope: Parameters<Caller['anmeldung']['count']>[0]['filter']) => {
    const [{ data, total }, count] = await Promise.all([
      caller.anmeldung.list({ filter: { scope } }),
      caller.anmeldung.count({ filter: scope }),
    ])
    // Liste und Zählung müssen immer dasselbe zeigen
    expect(count.total).toBe(total)
    return ids(data)
  }

  it('Liste und Zählung einer Veranstaltung zeigen nur erlaubte Anmeldungen', async () => {
    const scope = { type: 'veranstaltung', veranstaltungId: world.veranstaltung.id } as const
    const { eigene, fremde } = world

    expect(await list(admin, scope)).toEqual(ids([eigene.anmeldung, fremde.anmeldung]))
    expect(await list(leitung, scope)).toEqual([eigene.anmeldung.id])
    expect(await list(teilnehmer, scope)).toEqual([eigene.anmeldung.id])
    expect(await list(unbestaetigt, scope)).toEqual([])
  })

  it('Liste und Zählung einer fremden Ausschreibung sind leer', async () => {
    const scope = { type: 'unterveranstaltung', unterveranstaltungId: world.fremde.ausschreibung.id } as const

    expect(await list(admin, scope)).toEqual([world.fremde.anmeldung.id])
    expect(await list(leitung, scope)).toEqual([])
    expect(await list(teilnehmer, scope)).toEqual([])
    expect(await list(unbestaetigt, scope)).toEqual([])
  })

  it('Eigene Anmeldungen bleiben auch bei einer fremden Gliederung sichtbar', async () => {
    const { eigene, fremde } = world
    const privat = await createAnmeldung(fremde.ausschreibung.id, eigene.gliederungId, eigene.leitung.id)

    expect(await list(leitung, { type: 'own' })).toEqual([privat.id])
    expect(ids(await leitung.anmeldung.get({ anmeldungId: privat.id }))).toEqual([privat.id])
  })

  it('Einzelne Anmeldung und Anmeldungen einer Person', async () => {
    const { id: anmeldungId, personId } = world.fremde.anmeldung

    for (const input of [{ anmeldungId }, { personId }]) {
      expect(ids(await admin.anmeldung.get(input))).toEqual([anmeldungId])
      expect(ids(await fremdeLeitung.anmeldung.get(input))).toEqual([anmeldungId])
      expect(ids(await fremderTeilnehmer.anmeldung.get(input))).toEqual([anmeldungId])
      expect(await leitung.anmeldung.get(input)).toEqual([])
      expect(await teilnehmer.anmeldung.get(input)).toEqual([])
      expect(await unbestaetigt.anmeldung.get(input)).toEqual([])
    }
    await expect(leitung.anmeldung.get({})).rejects.toMatchObject({ code: 'BAD_REQUEST' })
  })
})

describe('Anmeldungen bearbeiten', () => {
  it.each(['verwaltungAnnehmen', 'verwaltungAblehnen', 'verwaltungStorno'] as const)(
    '%s nur für die eigene Gliederung',
    async (procedure) => {
      const { eigene, fremde } = world
      await expect(leitung.anmeldung[procedure]({ anmeldungId: fremde.anmeldung.id })).rejects.toMatchObject({
        code: 'NOT_FOUND',
      })
      await expect(unbestaetigt.anmeldung[procedure]({ anmeldungId: eigene.anmeldung.id })).rejects.toMatchObject({
        code: 'NOT_FOUND',
      })
      await expect(teilnehmer.anmeldung[procedure]({ anmeldungId: eigene.anmeldung.id })).rejects.toMatchObject({
        code: 'FORBIDDEN',
      })
      const unveraendert = await prisma.anmeldung.findUniqueOrThrow({ where: { id: fremde.anmeldung.id } })
      expect(unveraendert.status).toBe('OFFEN')

      await expect(leitung.anmeldung[procedure]({ anmeldungId: eigene.anmeldung.id })).resolves.toEqual({
        success: true,
      })
      await expect(admin.anmeldung[procedure]({ anmeldungId: fremde.anmeldung.id })).resolves.toEqual({
        success: true,
      })
    }
  )

  it('Entscheiden geht auch bei einer Person ohne Gliederung', async () => {
    const { anmeldung } = world.eigene
    await prisma.person.update({ where: { id: anmeldung.personId }, data: { gliederungId: null } })
    for (const procedure of ['verwaltungAnnehmen', 'verwaltungAblehnen', 'verwaltungStorno'] as const) {
      await expect(admin.anmeldung[procedure]({ anmeldungId: anmeldung.id })).resolves.toEqual({ success: true })
      expect(JSON.stringify(vi.mocked(sendMail).mock.lastCall)).toContain('"gliederung":"Musterstadt')
    }
  })

  it('Der Status einer fremden Anmeldung wird nicht verraten', async () => {
    const { id } = world.fremde.anmeldung
    await prisma.anmeldung.update({ where: { id }, data: { status: 'BESTAETIGT' } })
    await expect(leitung.anmeldung.verwaltungAnnehmen({ anmeldungId: id })).rejects.toMatchObject({ code: 'NOT_FOUND' })
  })

  it('Eine selbst angelegte Anmeldung bei einer fremden Gliederung bestätigt nur diese', async () => {
    const { eigene, fremde } = world
    const privat = await createAnmeldung(fremde.ausschreibung.id, eigene.gliederungId, eigene.leitung.id)
    await expect(leitung.anmeldung.verwaltungAnnehmen({ anmeldungId: privat.id })).rejects.toMatchObject({
      code: 'NOT_FOUND',
    })
  })

  it.each(['verwaltungPatch', 'gliederungPatch'] as const)('%s nur für die eigene Gliederung', async (procedure) => {
    const { eigene, fremde } = world
    const data = { comment: 'geändert' }
    await expect(leitung.anmeldung[procedure]({ id: fremde.anmeldung.id, data })).rejects.toMatchObject({
      code: 'NOT_FOUND',
    })
    await expect(leitung.anmeldung[procedure]({ id: eigene.anmeldung.id, data })).resolves.toBeDefined()
    await expect(admin.anmeldung[procedure]({ id: fremde.anmeldung.id, data })).resolves.toBeDefined()
  })

  it('Werte in Zusatzfeldern nur für erlaubte Anmeldungen und passende Felder', async () => {
    const { eigene, fremde, veranstaltungsfeld } = world
    const input = {
      anmeldungId: fremde.anmeldung.id,
      data: [{ id: veranstaltungsfeld.id, value: 'neu' }],
    }
    await expect(leitung.customFields.valuesUpdate(input)).rejects.toMatchObject({ code: 'NOT_FOUND' })
    await expect(teilnehmer.customFields.valuesUpdate(input)).rejects.toMatchObject({ code: 'NOT_FOUND' })
    await expect(
      teilnehmer.customFields.valuesUpdate({
        anmeldungId: eigene.anmeldung.id,
        data: [{ id: fremde.feld.id, value: 'neu' }],
      })
    ).rejects.toMatchObject({ code: 'BAD_REQUEST' })
    expect(await prisma.customFieldValue.count({ where: { anmeldungId: fremde.anmeldung.id } })).toBe(0)

    await teilnehmer.customFields.valuesUpdate({ ...input, anmeldungId: eigene.anmeldung.id })
    await leitung.customFields.valuesUpdate({ ...input, anmeldungId: eigene.anmeldung.id })
    expect(await prisma.customFieldValue.count({ where: { anmeldungId: eigene.anmeldung.id } })).toBe(1)
  })
})

describe('Öffentliche Anmeldung', () => {
  const anmelden = (
    unterveranstaltungId: string,
    gliederungId: string,
    { caller = ohneLogin, data, ...extra }: { caller?: typeof ohneLogin; data?: object; [key: string]: unknown } = {}
  ) =>
    caller.anmeldung.publicCreate({
      data: {
        unterveranstaltungId,
        gliederungId,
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
        ...data,
      } as never,
      customFieldValues: [],
      ...extra,
    })

  it('Personen aus dem Profil meldet nur an, wem sie gehören, und je Veranstaltung einmal', async () => {
    const [{ id: neueVeranstaltung }, kind] = await Promise.all([
      createVeranstaltung(),
      prisma.person.create({
        data: {
          firstname: 'Kaja',
          lastname: 'Testkind',
          email: 'alt@example.org',
          telefon: '1',
          gliederungId: world.fremde.gliederungId,
          verwaltetVonId: world.eigene.teilnehmer.id,
          notfallkontakte: { create: { firstname: 'Alt', lastname: 'Kontakt', telefon: '1' } },
        },
      }),
    ])
    const { gliederungId } = world.eigene
    const { id } = await createUnterveranstaltung(neueVeranstaltung, gliederungId)
    const mitPerson = (caller: typeof ohneLogin) =>
      anmelden(id, gliederungId, { caller, data: { firstname: 'Kaja', personId: kind.id } })

    await expect(mitPerson(ohneLogin)).rejects.toMatchObject({ code: 'NOT_FOUND' })
    await expect(mitPerson(fremderTeilnehmer)).rejects.toMatchObject({ code: 'NOT_FOUND' })
    const { anmeldungId } = await mitPerson(teilnehmer)
    await expect(mitPerson(teilnehmer)).rejects.toMatchObject({ code: 'BAD_REQUEST' })

    expect(
      await prisma.person.findUniqueOrThrow({ where: { id: kind.id }, include: { notfallkontakte: true, anmeldungen: true } })
    ).toMatchObject({
      email: 'mika@example.org',
      gliederungId: world.fremde.gliederungId,
      notfallkontakte: [],
      anmeldungen: [{ id: anmeldungId, accountId: world.eigene.teilnehmer.id }],
    })
  })

  it('Pflichtfragen brauchen eine Antwort, ohne Auswahl gelten alle Mahlzeiten und Nächte', async () => {
    const { id: veranstaltungId } = await createVeranstaltung()
    const { gliederungId } = world.eigene
    const { id } = await createUnterveranstaltung(veranstaltungId, gliederungId)
    const { id: mahlzeitId } = await prisma.mahlzeit.create({
      data: { veranstaltungId, date: new Date(), type: 'MITTAGESSEN' },
    })
    const { id: fieldId } = await prisma.customField.create({
      data: {
        name: 'Schwimmabzeichen',
        type: 'BASIC_INPUT',
        required: true,
        positions: ['PUBLIC_ANMELDUNG'],
        unterveranstaltungId: id,
      },
    })
    await expect(anmelden(id, gliederungId)).rejects.toMatchObject({ code: 'BAD_REQUEST' })
    await expect(
      anmelden(id, gliederungId, { customFieldValues: [{ fieldId, value: '' }] })
    ).rejects.toMatchObject({ code: 'BAD_REQUEST' })
    const { anmeldungId } = await anmelden(id, gliederungId, { customFieldValues: [{ fieldId, value: 'Bronze' }] })
    const anmeldung = await prisma.anmeldung.findUniqueOrThrow({
      where: { id: anmeldungId },
      include: { mahlzeiten: true },
    })
    expect(anmeldung.mahlzeiten.map((m) => m.id)).toEqual([mahlzeitId])
    expect(anmeldung.uebernachtungsTage.length).toBeGreaterThan(0)
  })

  it('Nach Meldeschluss hilft nur der passende Anmeldelink, und der nur einmal', async () => {
    const { gliederungId, leitung: ersteller } = world.eigene
    const geschlossen = await createUnterveranstaltung(world.veranstaltung.id, gliederungId, {
      meldeschluss: new Date(Date.now() - day),
    })
    const [link, andererLink] = await Promise.all(
      [crypto.randomUUID(), crypto.randomUUID()].map((accessToken) =>
        prisma.anmeldungLink.create({
          data: { unterveranstaltungId: geschlossen.id, accessToken, createdById: ersteller.id },
        })
      )
    )

    await expect(anmelden(geschlossen.id, gliederungId)).rejects.toMatchObject({ code: 'FORBIDDEN' })
    await expect(
      anmelden(geschlossen.id, gliederungId, { token: world.fremde.link.accessToken })
    ).rejects.toMatchObject({ code: 'FORBIDDEN' })
    expect(await prisma.anmeldungLink.count({ where: { unterveranstaltungId: geschlossen.id, usedAt: null } })).toBe(2)

    await anmelden(geschlossen.id, gliederungId, { token: link!.accessToken })
    await expect(anmelden(geschlossen.id, gliederungId, { token: link!.accessToken })).rejects.toMatchObject({
      code: 'FORBIDDEN',
    })
    expect(await prisma.anmeldungLink.findUniqueOrThrow({ where: { id: andererLink!.id } })).toEqual(andererLink)
  })

  it('Vor dem Meldebeginn nimmt der Server keine Anmeldung an', async () => {
    const { gliederungId } = world.eigene
    const geplant = await createUnterveranstaltung(world.veranstaltung.id, gliederungId, {
      meldebeginn: new Date(Date.now() + day),
      meldeschluss: new Date(Date.now() + 2 * day),
    })
    await expect(anmelden(geplant.id, gliederungId)).rejects.toMatchObject({ code: 'FORBIDDEN' })
  })

  it('Eine Anmeldung ohne Link lässt vorhandene Links gültig', async () => {
    const { ausschreibung, gliederungId, link } = world.eigene
    await anmelden(ausschreibung.id, gliederungId)
    expect(await prisma.anmeldungLink.findUniqueOrThrow({ where: { id: link.id } })).toEqual(link)
  })

  it('Felder einer anderen Ausschreibung werden abgelehnt', async () => {
    const { ausschreibung, gliederungId } = world.eigene
    await expect(
      anmelden(ausschreibung.id, gliederungId, { customFieldValues: [{ fieldId: world.fremde.feld.id, value: 'x' }] })
    ).rejects.toMatchObject({ code: 'BAD_REQUEST' })
  })
})

describe('Anmeldelinks', () => {
  it('nur für die eigene Gliederung und nie für Teilnehmende', async () => {
    const { eigene, fremde, veranstaltung } = world
    const alle = { type: 'veranstaltung', veranstaltungId: veranstaltung.id } as const
    const fremd = { type: 'unterveranstaltung', unterveranstaltungId: fremde.ausschreibung.id } as const

    expect(ids((await admin.anmeldungLink.list({ section: alle, table: {} })).data)).toEqual(
      ids([eigene.link, fremde.link])
    )
    expect(ids((await leitung.anmeldungLink.list({ section: alle, table: {} })).data)).toEqual([eigene.link.id])
    expect(await leitung.anmeldungLink.list({ section: fremd, table: {} })).toMatchObject({ data: [], total: 0 })

    await prisma.anmeldungLink.update({ where: { id: eigene.link.id }, data: { comment: 'Geschwisterkind' } })
    const suche = {
      filter: { comment: 'geschwister' },
      orderBy: [{ id: 'createdBy_person_lastname' as const, desc: true }],
    }
    expect(ids((await admin.anmeldungLink.list({ section: alle, table: suche })).data)).toEqual([eigene.link.id])
    expect(await fremdeLeitung.anmeldungLink.list({ section: alle, table: suche })).toMatchObject({ total: 0 })
    expect(await unbestaetigt.anmeldungLink.list({ section: alle, table: {} })).toMatchObject({ data: [], total: 0 })
    await expect(teilnehmer.anmeldungLink.list({ section: alle, table: {} })).rejects.toMatchObject({
      code: 'FORBIDDEN',
    })
  })
})

describe('Personen', () => {
  it('ansehen nur, wer die Person verwaltet oder angemeldet hat', async () => {
    const id = world.fremde.anmeldung.personId
    await expect(leitung.person.get({ id })).rejects.toThrow()
    await expect(teilnehmer.person.get({ id })).rejects.toThrow()
    await expect(unbestaetigt.person.get({ id: world.eigene.anmeldung.personId })).rejects.toThrow()

    for (const caller of [admin, fremdeLeitung, fremderTeilnehmer]) {
      await expect(caller.person.get({ id })).resolves.toMatchObject({ id })
    }
  })

  it('Die Leitung sieht auch Angemeldete aus anderen Gliederungen in der eigenen Ausschreibung', async () => {
    const { eigene, fremde } = world
    const gast = await createAnmeldung(eigene.ausschreibung.id, fremde.gliederungId)
    await expect(leitung.person.get({ id: gast.personId })).resolves.toMatchObject({ id: gast.personId })
  })

  it('Liste für Teilnehmende enthält nur eigene Personen', async () => {
    const { data } = await teilnehmer.person.list({})
    expect(ids(data)).toEqual(ids([{ id: world.eigene.anmeldung.personId }, { id: world.eigene.teilnehmer.personId }]))
  })

  it('ändern nur mit Zugriff', async () => {
    const id = world.fremde.anmeldung.personId
    const input = { id, data: { firstname: 'Neu' } }
    await expect(leitung.person.patch(input)).rejects.toMatchObject({ code: 'NOT_FOUND' })
    await expect(teilnehmer.person.patch(input)).rejects.toMatchObject({ code: 'NOT_FOUND' })
    await expect(fremdeLeitung.person.patch(input)).resolves.toMatchObject({ firstname: 'Neu' })
  })

  it('Eine selbst eingetragene Gliederung verschafft keinen Zugriff', async () => {
    // Zugriff kommt nur aus der bestätigten Verwaltung einer Gliederung, nicht aus den Angaben zur Person
    await leitung.person.patch({
      id: world.eigene.leitung.personId,
      data: { gliederungId: world.fremde.gliederungId },
    })
    await expect(
      leitung.person.patch({ id: world.fremde.teilnehmer.personId, data: { firstname: 'Neu' } })
    ).rejects.toMatchObject({ code: 'NOT_FOUND' })
    await expect(
      leitung.customFields.unterveranstaltungDelete({
        unterveranstaltungId: world.fremde.ausschreibung.id,
        fieldId: world.fremde.feld.id,
      })
    ).rejects.toMatchObject({ code: 'NOT_FOUND' })
  })

  it('Ein neues Foto lässt die Notfallkontakte stehen', async () => {
    const { personId } = world.eigene.anmeldung
    await leitung.person.patch({ id: personId, data: { photoId: null } })
    expect(await prisma.notfallkontakt.count({ where: { personId } })).toBe(1)
  })
})

describe('Ausschreibungen und Veranstaltungen', () => {
  it('ansehen und ändern nur für die eigene Gliederung', async () => {
    const { eigene, fremde } = world
    await expect(leitung.unterveranstaltung.gliederungGet({ id: fremde.ausschreibung.id })).rejects.toThrow()
    await expect(leitung.unterveranstaltung.gliederungGet({ id: eigene.ausschreibung.id })).resolves.toBeDefined()

    const data = { beschreibung: 'geändert' }
    await expect(
      leitung.unterveranstaltung.gliederungPatch({ id: fremde.ausschreibung.id, data })
    ).rejects.toMatchObject({ code: 'NOT_FOUND' })
    await expect(
      unbestaetigt.unterveranstaltung.gliederungPatch({ id: eigene.ausschreibung.id, data })
    ).rejects.toMatchObject({ code: 'NOT_FOUND' })
    await leitung.unterveranstaltung.gliederungPatch({ id: eigene.ausschreibung.id, data })
  })

  it('Listen zeigen nur die eigenen Ausschreibungen und deren Zahlen', async () => {
    const { eigene, fremde, veranstaltung } = world
    await prisma.anmeldung.updateMany({
      where: { id: { in: [eigene.anmeldung.id, fremde.anmeldung.id] } },
      data: { status: 'BESTAETIGT' },
    })
    const mode = { mode: 'veranstaltung', veranstaltungId: veranstaltung.id } as const
    const fremd = { mode: 'gliederung', gliederungId: fremde.gliederungId } as const

    expect(ids((await leitung.unterveranstaltung.list({ mode, table: {} })).data)).toEqual([eigene.ausschreibung.id])
    expect((await leitung.unterveranstaltung.list({ mode: fremd, table: {} })).data).toEqual([])

    for (const [caller, anzahl] of [
      [leitung, 1],
      [admin, 2],
      [unbestaetigt, 0],
    ] as const) {
      const einzeln = await caller.veranstaltung.verwaltungGet({ id: veranstaltung.id })
      expect(einzeln.anzahlAnmeldungen).toBe(anzahl)
      const tabelle = await caller.veranstaltung.table({ filter: { name: veranstaltung.name } })
      expect(tabelle.data[0]?.anzahlAnmeldungen).toBe(anzahl)
      const liste = await caller.veranstaltung.list()
      expect(liste.find(({ id }) => id === veranstaltung.id)?.anzahlAnmeldungen).toBe(anzahl)
    }
  })
})

describe('Zusammenfassung einer Ausschreibung', () => {
  it('nur für die eigene Gliederung, mit Zahlen und bestätigten Verantwortlichen', async () => {
    const { eigene, fremde } = world
    const { id } = eigene.ausschreibung
    await createAnmeldung(id, eigene.gliederungId)
    await prisma.anmeldung.update({ where: { id: eigene.anmeldung.id }, data: { status: 'BESTAETIGT' } })

    await expect(leitung.unterveranstaltung.summary({ id: fremde.ausschreibung.id })).rejects.toMatchObject({
      code: 'NOT_FOUND',
    })
    await expect(unbestaetigt.unterveranstaltung.summary({ id })).rejects.toMatchObject({ code: 'NOT_FOUND' })
    await expect(teilnehmer.unterveranstaltung.summary({ id })).rejects.toMatchObject({ code: 'FORBIDDEN' })

    for (const caller of [leitung, admin]) {
      expect(await caller.unterveranstaltung.summary({ id })).toEqual({
        anmeldungen: { total: 2, OFFEN: 1, BESTAETIGT: 1, STORNIERT: 0, ABGELEHNT: 0 },
        dokumente: 0,
        felder: 2,
        anmeldelinks: 1,
        verantwortliche: [{ id: eigene.leitung.id, email: eigene.leitung.email, name: 'Test GLIEDERUNG_ADMIN' }],
      })
    }
  })
})

describe('Ausschreibung öffnen', () => {
  it('meldet fremde und unbekannte Ausschreibungen als nicht gefunden', async () => {
    const { eigene, fremde } = world
    await expect(leitung.unterveranstaltung.gliederungGet({ id: eigene.ausschreibung.id })).resolves.toMatchObject({
      id: eigene.ausschreibung.id,
    })
    await expect(leitung.unterveranstaltung.gliederungGet({ id: fremde.ausschreibung.id })).rejects.toMatchObject({
      code: 'NOT_FOUND',
    })
    await expect(admin.unterveranstaltung.verwaltungGet({ id: eigene.gliederungId })).rejects.toMatchObject({
      code: 'NOT_FOUND',
    })
  })
})

describe('Dateien verknüpfen', () => {
  const upload = (uploadedById: string | null) =>
    prisma.file.create({
      data: { provider: 'LOCAL', key: crypto.randomUUID(), mimetype: 'application/pdf', size: 2048, uploadedById },
    })
  const ablehnung = { code: 'BAD_REQUEST' }

  it('Dokumente und Bilder nur aus eigenen, noch nicht verwendeten Dateien', async () => {
    const { eigene, fremde } = world
    const { id } = eigene.ausschreibung
    const mitDatei = (fileId: string) => ({ id, data: { addDocuments: [{ name: 'Packliste', fileId }] } })
    const mitBild = (fileId: string) => ({ id, data: { bilder: [{ name: 'Bild', fileId }] } })

    const fremdeDatei = await upload(fremde.leitung.id)
    const person = await prisma.person.findUniqueOrThrow({ where: { id: fremde.anmeldung.personId } })
    const foto = await upload(eigene.leitung.id)
    await prisma.person.update({ where: { id: person.id }, data: { photoId: foto.id } })

    for (const fileId of [fremdeDatei.id, foto.id]) {
      await expect(leitung.unterveranstaltung.gliederungPatch(mitDatei(fileId))).rejects.toMatchObject(ablehnung)
      await expect(leitung.unterveranstaltung.marketingPatch(mitBild(fileId))).rejects.toMatchObject(ablehnung)
      await expect(admin.unterveranstaltung.verwaltungPatch(mitDatei(fileId))).rejects.toMatchObject(ablehnung)
    }

    const eigeneDatei = await upload(eigene.leitung.id)
    await leitung.unterveranstaltung.gliederungPatch(mitDatei(eigeneDatei.id))
    await expect(leitung.unterveranstaltung.gliederungPatch(mitDatei(eigeneDatei.id))).rejects.toMatchObject(ablehnung)

    expect(await leitung.unterveranstaltung.documents({ id })).toEqual([
      {
        id: expect.any(String) as string,
        name: 'Packliste',
        fileId: eigeneDatei.id,
        mimetype: 'application/pdf',
        size: 2048,
        uploadedBy: 'Test GLIEDERUNG_ADMIN',
      },
    ])
    await expect(fremdeLeitung.unterveranstaltung.documents({ id })).rejects.toMatchObject({ code: 'NOT_FOUND' })
    await expect(teilnehmer.unterveranstaltung.documents({ id })).rejects.toMatchObject({ code: 'FORBIDDEN' })
  })

  it('Personenfotos nur aus eigenen, noch nicht verwendeten Dateien', async () => {
    const { eigene, fremde } = world
    const id = eigene.anmeldung.personId
    const fremdesFoto = await upload(fremde.leitung.id)
    const eigenesFoto = await upload(eigene.leitung.id)

    await expect(leitung.person.patch({ id, data: { photoId: fremdesFoto.id } })).rejects.toMatchObject(ablehnung)
    await expect(
      ohneLogin.anmeldung.anmeldungFotoUpload({
        unterveranstaltungId: eigene.ausschreibung.id,
        anmeldungId: eigene.anmeldung.id,
        accessToken: eigene.anmeldung.accessToken!,
        fileId: fremdesFoto.id,
      })
    ).rejects.toMatchObject(ablehnung)

    await leitung.person.patch({ id, data: { photoId: eigenesFoto.id } })
    await leitung.person.patch({ id, data: { photoId: eigenesFoto.id } })
    expect((await prisma.person.findUniqueOrThrow({ where: { id } })).photoId).toBe(eigenesFoto.id)
  })
})

describe('Zusatzfelder', () => {
  const data = {
    name: 'Neu',
    description: '',
    type: 'BASIC_INPUT' as const,
    required: false,
    options: [],
    positions: ['PUBLIC_ANMELDUNG' as const],
  }

  it('verwalten nur in der eigenen Ausschreibung', async () => {
    const { eigene, fremde, veranstaltungsfeld } = world
    const fremd = { unterveranstaltungId: fremde.ausschreibung.id }
    const verboten = [
      () => leitung.customFields.unterveranstaltungCreate({ ...fremd, data }),
      () => leitung.customFields.update({ fieldId: fremde.feld.id, data }),
      () => leitung.customFields.update({ fieldId: veranstaltungsfeld.id, data }),
      () => leitung.customFields.unterveranstaltungDelete({ ...fremd, fieldId: fremde.feld.id }),
      () => leitung.customFields.unterveranstaltungOrder({ ...fremd, fields: [fremde.feld.id] }),
      () => unbestaetigt.customFields.update({ fieldId: eigene.feld.id, data }),
    ]
    for (const aufruf of verboten) {
      await expect(aufruf()).rejects.toMatchObject({ code: 'NOT_FOUND' })
    }
    // Ein fremdes Feld lässt sich auch nicht über die eigene Ausschreibung löschen
    const eigen = { unterveranstaltungId: eigene.ausschreibung.id }
    await expect(leitung.customFields.unterveranstaltungDelete({ ...eigen, fieldId: fremde.feld.id })).rejects.toThrow()

    // Eine Auswahl braucht Optionen, ein Schalter nicht
    const auswahl = { ...data, type: 'BASIC_SELECT' as const }
    await expect(leitung.customFields.unterveranstaltungCreate({ ...eigen, data: auswahl })).rejects.toMatchObject({ code: 'BAD_REQUEST' })
    const schalter = { ...data, type: 'BASIC_SWITCH' as const }
    await leitung.customFields.unterveranstaltungCreate({ ...eigen, data: schalter })
    await leitung.customFields.unterveranstaltungCreate({ ...eigen, data })
    await leitung.customFields.update({ fieldId: eigene.feld.id, data })
    await leitung.customFields.unterveranstaltungOrder({ ...eigen, fields: [eigene.feld.id] })
    await leitung.customFields.unterveranstaltungDelete({ ...eigen, fieldId: eigene.feld.id })
  })
})

describe('Listen und Exporte', () => {
  it('Zahlen und Protokoll nur aus dem eigenen Bereich', async () => {
    const auswahl = { veranstaltungId: world.veranstaltung.id }
    for (const caller of [teilnehmer, ohneLogin]) {
      await expect(caller.veranstaltung.exporte(auswahl)).rejects.toMatchObject({ code: 'FORBIDDEN' })
    }
    const geladen = (subjectId: string, was: string) =>
      prisma.activity.create({
        data: { type: 'OTHER', subjectType: 'unterveranstaltung', subjectId, description: `${was} heruntergeladen` },
      })
    await geladen(world.eigene.ausschreibung.id, 'Fotos')
    await geladen(world.fremde.ausschreibung.id, 'Verpflegung')
    await geladen(world.veranstaltung.id, 'Rechnungsimport')
    const eigene = await leitung.veranstaltung.exporte(auswahl)
    expect(eigene.zuletzt.map(({ name }) => name)).toEqual(['Fotos'])
    expect(eigene.anzahl).toBe(1)
    expect((await unbestaetigt.veranstaltung.exporte(auswahl).catch(() => ({ anzahl: 0 }))).anzahl).toBe(0)
    const fremd = { ...auswahl, unterveranstaltungId: world.fremde.ausschreibung.id }
    expect((await leitung.veranstaltung.exporte(fremd)).anzahl).toBe(0)

    const alle = await admin.veranstaltung.exporte(auswahl)
    const eine = await admin.veranstaltung.exporte({ ...auswahl, unterveranstaltungId: world.eigene.ausschreibung.id })
    expect(alle.anzahl).toBeGreaterThan(eine.anzahl)
    expect(eine.anzahl).toBeGreaterThan(0)
  })
})

describe('Anwesenheit', () => {
  const stand = async (caller: Caller) => {
    const personen = await caller.anwesenheit.list({ veranstaltungId: world.veranstaltung.id })
    return personen.map(({ id, daSeit }) => ({ id, da: daSeit !== null }))
  }

  beforeEach(async () => {
    const ids = [world.eigene.anmeldung.id, world.fremde.anmeldung.id]
    await prisma.anmeldung.updateMany({ where: { id: { in: ids } }, data: { status: 'BESTAETIGT' } })
  })

  it('zeigt nur verwaltete und bestätigte Personen', async () => {
    const { eigene, fremde, veranstaltung } = world
    const offen = await createAnmeldung(eigene.ausschreibung.id, eigene.gliederungId)

    expect(ids(await stand(admin))).toEqual(ids([eigene.anmeldung, fremde.anmeldung]))
    expect(await stand(leitung)).toEqual([{ id: eigene.anmeldung.id, da: false }])
    expect(await stand(unbestaetigt)).toEqual([])
    await expect(stand(teilnehmer)).rejects.toMatchObject({ code: 'FORBIDDEN' })
    await expect(ohneLogin.anwesenheit.list({ veranstaltungId: veranstaltung.id })).rejects.toMatchObject({
      code: 'FORBIDDEN',
    })
    await expect(admin.anwesenheit.abhaken({ anmeldungIds: [offen.id], da: true })).rejects.toMatchObject({
      code: 'NOT_FOUND',
    })
  })

  it('abhaken und ankündigen nur in der eigenen Gliederung', async () => {
    const [eigene, fremde] = [world.eigene.anmeldung.id, world.fremde.anmeldung.id]

    // Eine fremde Person in der Liste verhindert den ganzen Vorgang
    await expect(leitung.anwesenheit.abhaken({ anmeldungIds: [eigene, fremde], da: true })).rejects.toMatchObject({
      code: 'NOT_FOUND',
    })
    await expect(leitung.anwesenheit.erwartet({ anmeldungId: fremde, kommtGegen: '18:00' })).rejects.toMatchObject({
      code: 'NOT_FOUND',
    })
    await expect(teilnehmer.anwesenheit.abhaken({ anmeldungIds: [eigene], da: true })).rejects.toMatchObject({
      code: 'FORBIDDEN',
    })
    await expect(teilnehmer.anwesenheit.erwartet({ anmeldungId: eigene, kommtGegen: null })).rejects.toMatchObject({
      code: 'FORBIDDEN',
    })
    expect(await prisma.anwesenheit.count({ where: { anmeldungId: { in: [eigene, fremde] } } })).toBe(0)

    await leitung.anwesenheit.erwartet({ anmeldungId: eigene, kommtGegen: '18:00' })
    await leitung.anwesenheit.abhaken({ anmeldungIds: [eigene], da: true })
    expect(await stand(leitung)).toEqual([{ id: eigene, da: true }])
  })

  it('ein zweites Abhaken behält Uhrzeit und Person', async () => {
    const anmeldungId = world.eigene.anmeldung.id
    const lesen = () => prisma.anwesenheit.findUniqueOrThrow({ where: { anmeldungId } })

    await leitung.anwesenheit.abhaken({ anmeldungIds: [anmeldungId], da: true })
    const zuerst = await lesen()
    await admin.anwesenheit.abhaken({ anmeldungIds: [anmeldungId], da: true })
    expect(await lesen()).toEqual(zuerst)
    expect(zuerst.abgehaktVonId).toBe(world.eigene.leitung.id)

    await admin.anwesenheit.abhaken({ anmeldungIds: [anmeldungId], da: false })
    expect(await lesen()).toMatchObject({ daSeit: null, abgehaktVonId: null })
    expect(await prisma.activity.count({ where: { subjectId: anmeldungId, type: 'UPDATE' } })).toBe(2)
  })

  it('nimmt nur echte Uhrzeiten an', async () => {
    const anmeldungId = world.eigene.anmeldung.id
    for (const kommtGegen of ['24:00', '18', 'abends']) {
      await expect(leitung.anwesenheit.erwartet({ anmeldungId, kommtGegen })).rejects.toMatchObject({
        code: 'BAD_REQUEST',
      })
    }
  })
})

describe('FAQ', () => {
  const faq = { question: 'Neu?', answer: 'Ja', category: 'Sonstiges' }

  it('verwalten nur in der eigenen Ausschreibung', async () => {
    const { eigene, fremde } = world
    const fremd = { unterveranstaltungId: fremde.ausschreibung.id }
    const eigen = { unterveranstaltungId: eigene.ausschreibung.id }

    await expect(leitung.faq.list(fremd)).rejects.toMatchObject({ code: 'NOT_FOUND' })
    await expect(leitung.faq.create({ ...fremd, faq })).rejects.toMatchObject({ code: 'NOT_FOUND' })
    await expect(leitung.faq.update({ ...fremd, id: fremde.faq.id, faq })).rejects.toMatchObject({ code: 'NOT_FOUND' })
    await expect(leitung.faq.update({ ...eigen, id: fremde.faq.id, faq })).rejects.toThrow()
    await expect(leitung.faq.delete(fremde.faq.id)).rejects.toThrow()
    expect(await prisma.faq.findUnique({ where: { id: fremde.faq.id } })).toMatchObject({ question: 'Wann?' })

    expect(await leitung.faq.searchCategory({ term: fremde.faq.category.name })).toEqual([])
    expect(await leitung.faq.searchCategory({ term: eigene.faq.category.name })).toHaveLength(1)

    await leitung.faq.create({ ...eigen, faq })
    await leitung.faq.update({ ...eigen, id: eigene.faq.id, faq })
    expect((await leitung.faq.list(eigen)).Sonstiges).toHaveLength(2)
    await leitung.faq.delete(eigene.faq.id)
  })
})

describe('Accounts', () => {
  it('Ein nicht aktiver Account hat trotz gültigem Token keinen Zugriff', async () => {
    for (const status of ['DEAKTIVIERT', 'OFFEN'] as const) {
      const caller = await callerFor(await createAccount('ADMIN', { status }))
      await expect(caller.person.authenticatedGet()).rejects.toMatchObject({ code: 'FORBIDDEN' })
      await expect(caller.account.verwaltungList({})).rejects.toMatchObject({ code: 'FORBIDDEN' })
    }
  })

  it('Der Link zur Bestätigung der E-Mail hebt eine Sperre nicht auf', async () => {
    const gesperrt = await createAccount('USER', { status: 'DEAKTIVIERT' })
    const activationToken = crypto.randomUUID()
    await prisma.account.update({ where: { id: gesperrt.id }, data: { activationToken } })
    await ohneLogin.account.emailConfirm({ activationToken })
    expect(await prisma.account.findUnique({ where: { id: gesperrt.id } })).toMatchObject({ status: 'DEAKTIVIERT' })
  })

  it('Über Anfragen entscheidet nur die betroffene Gliederung', async () => {
    const { id: requestId } = await prisma.gliederungToAccount.findFirstOrThrow({
      where: { accountId: world.unbestaetigt.id },
    })
    await expect(
      fremdeLeitung.access.requestGliederungAdminDecide({ requestId, decision: true })
    ).rejects.toMatchObject({ code: 'NOT_FOUND' })
    await expect(unbestaetigt.access.requestGliederungAdminDecide({ requestId, decision: true })).rejects.toThrow()
    await expect(leitung.access.requestGliederungAdminDecide({ requestId, decision: true })).resolves.toBe(true)
  })
})

describe('Anmeldung im Detail', () => {
  const scope = () => ({ type: 'veranstaltung', veranstaltungId: world.veranstaltung.id }) as const

  it('zeigt nur erlaubte Anmeldungen und blättert nur durch diese', async () => {
    const { eigene, fremde } = world
    const eingabe = (anmeldungId: string) => ({ anmeldungId, scope: scope() })

    for (const caller of [leitung, teilnehmer, unbestaetigt]) {
      await expect(caller.anmeldung.detail(eingabe(fremde.anmeldung.id))).rejects.toMatchObject({ code: 'NOT_FOUND' })
    }
    expect(await leitung.anmeldung.detail(eingabe(eigene.anmeldung.id))).toMatchObject({
      vorigeId: null,
      naechsteId: null,
      verwaltet: true,
    })
    expect(await teilnehmer.anmeldung.detail(eingabe(eigene.anmeldung.id))).toMatchObject({ verwaltet: false })
    // Die fremde Anmeldung ist die neuere und steht deshalb davor
    expect(await admin.anmeldung.detail(eingabe(eigene.anmeldung.id))).toMatchObject({
      vorigeId: fremde.anmeldung.id,
      naechsteId: null,
    })
  })

  it('Verlauf und Notizen sieht nur, wer die Anmeldung verwaltet', async () => {
    const anmeldungId = world.eigene.anmeldung.id
    const { id } = await leitung.anmeldung.notizCreate({ anmeldungId, text: '<p>Bringt Medikamente mit</p>' })

    expect(await leitung.anmeldung.verlauf({ anmeldungId })).toMatchObject([{ id, art: 'notiz', eigene: true }])
    expect(await admin.anmeldung.verlauf({ anmeldungId })).toMatchObject([{ id, art: 'notiz', eigene: false }])
    for (const caller of [fremdeLeitung, unbestaetigt]) {
      await expect(caller.anmeldung.verlauf({ anmeldungId })).rejects.toMatchObject({ code: 'NOT_FOUND' })
      await expect(caller.anmeldung.notizCreate({ anmeldungId, text: 'x' })).rejects.toMatchObject({ code: 'NOT_FOUND' })
      await expect(caller.anmeldung.notizRemove({ id })).rejects.toMatchObject({ code: 'NOT_FOUND' })
    }
    await expect(teilnehmer.anmeldung.verlauf({ anmeldungId })).rejects.toMatchObject({ code: 'FORBIDDEN' })
    await expect(admin.anmeldung.notizRemove({ id })).rejects.toMatchObject({ code: 'NOT_FOUND' })
    expect(JSON.stringify(await teilnehmer.anmeldung.detail({ anmeldungId, scope: scope() }))).not.toContain('Medikamente')

    await leitung.anmeldung.notizRemove({ id })
    expect(await leitung.anmeldung.verlauf({ anmeldungId })).toEqual([])
  })

  it('Verpflegung nur für verwaltete Anmeldungen und nur aus derselben Veranstaltung', async () => {
    const { veranstaltung, eigene } = world
    const andere = await createVeranstaltung()
    const mahlzeit = (veranstaltungId: string) =>
      prisma.mahlzeit.create({ data: { veranstaltungId, type: 'ABENDESSEN', date: veranstaltung.beginn } })
    const [passend, falsch] = [await mahlzeit(veranstaltung.id), await mahlzeit(andere.id)]
    const { beginn, ende } = await prisma.veranstaltung.findUniqueOrThrow({ where: { id: veranstaltung.id } })
    const eingabe = { anmeldungId: eigene.anmeldung.id, mahlzeitenIds: [passend.id], uebernachtungsTage: [beginn] }

    await expect(fremdeLeitung.anmeldung.verpflegungPatch(eingabe)).rejects.toMatchObject({ code: 'NOT_FOUND' })
    await expect(
      leitung.anmeldung.verpflegungPatch({ ...eingabe, mahlzeitenIds: [falsch.id] })
    ).rejects.toMatchObject({ code: 'BAD_REQUEST' })
    await expect(
      leitung.anmeldung.verpflegungPatch({ ...eingabe, uebernachtungsTage: [ende] })
    ).rejects.toMatchObject({ code: 'BAD_REQUEST' })

    await leitung.anmeldung.verpflegungPatch(eingabe)
    const detail = await leitung.anmeldung.detail({ anmeldungId: eigene.anmeldung.id, scope: scope() })
    expect(detail.mahlzeiten).toEqual([{ id: passend.id }])
    expect(detail.uebernachtungsTage).toEqual([beginn])
  })

  it('Erinnert nur an fehlende Fotos der eigenen Gliederung und nur einmal am Tag', async () => {
    vi.mocked(sendMail).mockResolvedValue({} as never)
    const { eigene, fremde } = world
    await prisma.person.updateMany({
      where: { id: { in: [eigene.anmeldung.personId, fremde.anmeldung.personId] } },
      data: { photoId: null },
    })

    expect(await leitung.anmeldung.fotoErinnerung({ anmeldungId: fremde.anmeldung.id })).toEqual({
      verschickt: 0,
      ausgelassen: 0,
    })
    expect(await leitung.anmeldung.fotoErinnerung({ scope: scope() })).toEqual({ verschickt: 1, ausgelassen: 0 })
    expect(await admin.anmeldung.fotoErinnerung({ scope: scope() })).toEqual({ verschickt: 1, ausgelassen: 1 })
    await expect(teilnehmer.anmeldung.fotoErinnerung({ scope: scope() })).rejects.toMatchObject({ code: 'FORBIDDEN' })
  })
})

describe('Gespeicherte Filter', () => {
  const eingabe = { table: 'anmeldungen', name: 'Ohne Foto', filters: [{ id: 'foto', value: 'fehlt' }] }

  it('gehören zum Account und sind für andere unsichtbar', async () => {
    const { id } = await leitung.tableFilter.save(eingabe)

    expect(await leitung.tableFilter.list({ table: 'anmeldungen' })).toEqual([
      { id, name: 'Ohne Foto', filters: eingabe.filters },
    ])
    expect(await leitung.tableFilter.list({ table: 'personen' })).toEqual([])
    expect(await admin.tableFilter.list({ table: 'anmeldungen' })).toEqual([])
    await expect(admin.tableFilter.remove({ id })).rejects.toMatchObject({ code: 'NOT_FOUND' })
    await expect(ohneLogin.tableFilter.list({ table: 'anmeldungen' })).rejects.toMatchObject({ code: 'FORBIDDEN' })

    await leitung.tableFilter.remove({ id })
    expect(await leitung.tableFilter.list({ table: 'anmeldungen' })).toEqual([])
  })

  it('ein gleicher Name ersetzt den eigenen Filter und lässt fremde stehen', async () => {
    const { id } = await leitung.tableFilter.save(eingabe)
    await admin.tableFilter.save(eingabe)
    const filters = [{ id: 'status', value: ['OFFEN'] }]

    expect(await leitung.tableFilter.save({ ...eingabe, filters })).toEqual({ id })
    expect((await leitung.tableFilter.list({ table: 'anmeldungen' }))[0]?.filters).toEqual(filters)
    expect((await admin.tableFilter.list({ table: 'anmeldungen' }))[0]?.filters).toEqual(eingabe.filters)
  })
})

describe('Listen filtern', () => {
  it('Filterwerte nennen nur Gliederungen und Ausschreibungen aus dem eigenen Ausschnitt', async () => {
    const filter = { type: 'veranstaltung', veranstaltungId: world.veranstaltung.id } as const
    const { eigene, fremde } = world

    const fuerLeitung = await leitung.anmeldung.filterOptions({ filter })
    expect(ids(fuerLeitung.ausschreibungen)).toEqual([eigene.ausschreibung.id])
    expect(ids(fuerLeitung.gliederungen)).toEqual([eigene.gliederungId])
    const fuerAdmin = await admin.anmeldung.filterOptions({ filter })
    expect(ids(fuerAdmin.ausschreibungen)).toEqual(ids([eigene.ausschreibung, fremde.ausschreibung]))
    expect(ids((await teilnehmer.person.filterOptions()).gliederungen)).toEqual([eigene.gliederungId])
  })

  it('Ein Filter öffnet keine fremden Anmeldungen', async () => {
    const scope = { type: 'veranstaltung', veranstaltungId: world.veranstaltung.id } as const
    const filter = { scope, ausschreibung: [world.fremde.ausschreibung.id] }

    expect((await leitung.anmeldung.list({ filter })).data).toEqual([])
    expect(ids((await admin.anmeldung.list({ filter })).data)).toEqual([world.fremde.anmeldung.id])
  })

  it('Vor- und Nachname zusammen finden die Person', async () => {
    const id = world.eigene.anmeldung.personId
    await prisma.person.update({ where: { id }, data: { firstname: 'Mila Sophie', lastname: 'Petersen' } })

    expect(ids((await admin.person.list({ filter: { name: 'petersen mila' } })).data)).toContain(id)
    expect(ids((await admin.person.list({ filter: { name: 'mila hansen' } })).data)).not.toContain(id)
  })

  it('Jede angebotene Sortierung läuft', async () => {
    const sort = (id: string) => [{ id, desc: true }] as never
    for (const id of ['name', 'edv', 'domain', 'unterveranstaltungen__count']) {
      await expect(admin.gliederung.list({ orderBy: sort(id) })).resolves.toBeDefined()
    }
    for (const id of ['person_lastname', 'person_birthday', 'person_gliederung_name', 'createdAt', 'status']) {
      await expect(admin.anmeldung.list({ orderBy: sort(id) })).resolves.toBeDefined()
    }
    for (const id of ['lastname', 'birthday', 'gliederung_name', 'email', 'anmeldungen__count']) {
      await expect(admin.person.list({ orderBy: sort(id) })).resolves.toBeDefined()
    }
    for (const id of ['person_lastname', 'email', 'role', 'status', 'activatedAt']) {
      await expect(admin.account.verwaltungList({ orderBy: sort(id) })).resolves.toBeDefined()
    }
    for (const id of ['name', 'address_city']) {
      await expect(admin.ort.table({ orderBy: sort(id) })).resolves.toBeDefined()
    }
    for (const id of ['createdAt', 'type', 'subjectType', 'causer_person_lastname']) {
      await expect(admin.activity.list({ orderBy: sort(id) })).resolves.toBeDefined()
    }
    for (const id of ['veranstaltung_name', 'gliederung_name', 'type', 'meldeschluss', 'teilnahmegebuehr']) {
      await expect(admin.unterveranstaltung.list({ table: { orderBy: sort(id) } })).resolves.toBeDefined()
    }
  })
})

describe('Programm', () => {
  it('Vorschläge bekommt nur, wer Programmpunkte anlegen darf', async () => {
    await expect(leitung.program.searchResponsibles('')).rejects.toMatchObject({ code: 'FORBIDDEN' })
    await expect(leitung.program.searchLocation('')).rejects.toMatchObject({ code: 'FORBIDDEN' })
    await expect(admin.program.searchLocation('')).resolves.toBeDefined()
  })

  it('Das Ende liegt nicht vor dem Beginn, Pflichtangaben sind gefüllt', async () => {
    const data = {
      name: 'Lagerfeuer',
      description: '',
      location: 'Wiese',
      responsible: 'Crew',
      startingAt: new Date('2028-05-01T20:00:00Z'),
      endingAt: new Date('2028-05-01T22:00:00Z'),
    }
    const anlegen = (angaben: Partial<typeof data>) =>
      admin.program.create({ veranstaltungId: world.veranstaltung.id, data: { ...data, ...angaben } })
    await expect(anlegen({ endingAt: new Date('2028-05-01T19:00:00Z') })).rejects.toMatchObject({ code: 'BAD_REQUEST' })
    await expect(anlegen({ location: ' ' })).rejects.toMatchObject({ code: 'BAD_REQUEST' })
    await expect(anlegen({})).resolves.toBeUndefined()
  })
})

describe('Fotos und Dokumente', () => {
  it('Fotos bekommt nur, wer die Person sehen darf', async () => {
    const { person, accessToken } = world.fremde.anmeldung
    const id = person.photoId!

    for (const caller of [ohneLogin, leitung, teilnehmer, unbestaetigt]) {
      expect(await caller.file.fileGetUrl({ id })).toBeNull()
      expect(await caller.file.fileGetUrl({ id, personId: person.id })).toBeNull()
    }
    expect(await ohneLogin.file.fileGetUrl({ id, accessToken: world.eigene.anmeldung.accessToken! })).toBeNull()

    for (const caller of [admin, fremdeLeitung, fremderTeilnehmer]) {
      expect(await caller.file.fileGetUrl({ id })).toContain(id)
    }
    expect(await ohneLogin.file.fileGetUrl({ id, accessToken: accessToken! })).toContain(id)
  })

  it('Noch nicht zugeordnete Dateien sieht nur, wer sie hochgeladen hat', async () => {
    const { id } = await leitung.file.fileCreate({ mimetype: 'image/png' })
    await prisma.file.update({ where: { id }, data: { uploaded: true } })
    expect(await leitung.file.fileGetUrl({ id })).toContain(id)
    for (const caller of [ohneLogin, fremdeLeitung, teilnehmer]) {
      expect(await caller.file.fileGetUrl({ id })).toBeNull()
    }
  })

  it('Dokumente einer Ausschreibung sind öffentlich', async () => {
    const { fileId } = await prisma.unterveranstaltungDocument.create({
      data: {
        name: 'Packliste',
        unterveranstaltung: { connect: { id: world.eigene.ausschreibung.id } },
        file: { create: { provider: 'LOCAL', key: crypto.randomUUID(), uploaded: true } },
      },
    })
    expect(await ohneLogin.file.fileGetUrl({ id: fileId })).toContain(fileId)
  })
})

describe('Veranstaltung verwalten', () => {
  const angaben = () => ({
    name: 'Herbstlager',
    beginn: new Date('2028-10-06'),
    ende: new Date('2028-10-09'),
    meldebeginn: new Date('2028-05-01'),
    meldeschluss: new Date('2028-09-01'),
    maxTeilnehmende: 80,
    teilnahmegebuehr: 40,
    ortId: '',
  })
  const ort = () => prisma.ort.create({ data: { name: 'Testgelände' } })
  const storno = {
    stornoBezug: 'BEGINN' as const,
    stornoEinheit: 'PROZENT' as const,
    stornoStufen: [
      { tage: 31, wert: 0 },
      { tage: 8, wert: 50 },
    ],
    stornoNachBeginn: 100,
    stornoErsatzpersonFrei: true,
    stornoTshirtVoll: true,
    stornoBegruendung: false,
  }

  it('Nur Admins legen an, ändern und löschen', async () => {
    const data = { ...angaben(), ortId: (await ort()).id }
    const { id } = world.veranstaltung
    for (const caller of [leitung, teilnehmer, ohneLogin]) {
      await expect(caller.veranstaltung.verwaltungCreate({ data })).rejects.toMatchObject({ code: 'FORBIDDEN' })
      await expect(caller.veranstaltung.verwaltungPatch({ id, data: { name: 'x' } })).rejects.toMatchObject({ code: 'FORBIDDEN' })
      await expect(caller.veranstaltung.stornoPatch({ id, data: storno })).rejects.toMatchObject({ code: 'FORBIDDEN' })
      await expect(caller.veranstaltung.verwaltungRemove({ id })).rejects.toMatchObject({ code: 'FORBIDDEN' })
    }
  })

  it('Übernimmt aus der Vorlage Felder, Programm und Storno, aber keine Anmeldungen', async () => {
    const { veranstaltung } = world
    await admin.veranstaltung.stornoPatch({ id: veranstaltung.id, data: storno })
    await prisma.programmPunkt.create({
      data: {
        veranstaltungId: veranstaltung.id,
        name: 'Begrüßung',
        location: 'Festplatz',
        responsible: 'Crew',
        startingAt: new Date(veranstaltung.beginn.getTime() + day / 2),
        endingAt: new Date(veranstaltung.beginn.getTime() + day),
      },
    })
    const data = { ...angaben(), ortId: (await ort()).id }
    const { id } = await admin.veranstaltung.verwaltungCreate({
      data,
      vorlage: { veranstaltungId: veranstaltung.id, feldIds: veranstaltung.customFields.map((f) => f.id) },
    })

    const neu = await prisma.veranstaltung.findUniqueOrThrow({
      where: { id },
      include: {
        customFields: true,
        programmPunkte: true,
        stornoStufen: true,
        mahlzeiten: true,
        unterveranstaltungen: true,
      },
    })
    expect(neu.customFields.map(({ name }) => name)).toEqual(['Feld der Veranstaltung'])
    expect(neu.programmPunkte[0]?.startingAt.toISOString().slice(0, 10)).toMatch(/^2028-10-0[67]$/)
    expect(neu.stornoStufen).toHaveLength(2)
    expect(neu.mahlzeiten).toHaveLength(9)
    expect(neu.unterveranstaltungen).toEqual([])
  })

  it('Entwürfe sehen nur Admins', async () => {
    const { id } = world.veranstaltung
    await admin.veranstaltung.verwaltungPatch({ id, data: { entwurf: true } })

    expect(ids(await admin.veranstaltung.list())).toContain(id)
    expect(ids(await leitung.veranstaltung.list())).not.toContain(id)
    await expect(leitung.veranstaltung.verwaltungGet({ id })).rejects.toThrow()
    await expect(leitung.veranstaltung.uebersicht({ veranstaltungId: id })).rejects.toThrow()
    await expect(ohneLogin.unterveranstaltung.publicGet({ id: world.eigene.ausschreibung.id })).rejects.toThrow()
  })

  it('Neuer Zeitraum behält vorhandene Mahlzeiten und ergänzt fehlende', async () => {
    const data = { ...angaben(), ortId: (await ort()).id }
    const { id } = await admin.veranstaltung.verwaltungCreate({ data, mahlzeiten: ['ABENDESSEN'] })
    const vorher = await prisma.mahlzeit.findMany({ where: { veranstaltungId: id }, orderBy: { date: 'asc' } })
    const ausschreibung = await createUnterveranstaltung(id, world.eigene.gliederungId)
    const anmeldung = await createAnmeldung(ausschreibung.id, world.eigene.gliederungId)

    await admin.veranstaltung.verwaltungPatch({ id, data: { ende: new Date('2028-10-10') } })
    const nachher = await prisma.mahlzeit.findMany({
      where: { veranstaltungId: id },
      orderBy: { date: 'asc' },
      include: { anmeldung: { select: { id: true } } },
    })
    expect(nachher).toHaveLength(4)
    expect(nachher.slice(0, 3).map((m) => m.id)).toEqual(vorher.map((m) => m.id))
    expect(nachher[3]?.anmeldung).toEqual([{ id: anmeldung.id }])
  })

  it('Löschen geht nur ohne bestätigte Anmeldungen', async () => {
    const { id } = world.veranstaltung
    await prisma.anmeldung.update({ where: { id: world.eigene.anmeldung.id }, data: { status: 'BESTAETIGT' } })
    await expect(admin.veranstaltung.verwaltungRemove({ id })).rejects.toThrow('bestätigte Anmeldungen')

    await prisma.anmeldung.update({ where: { id: world.eigene.anmeldung.id }, data: { status: 'ABGELEHNT' } })
    await admin.veranstaltung.verwaltungRemove({ id })
    expect(await prisma.veranstaltung.count({ where: { id } })).toBe(0)
  })

  it('Lehnt vertauschte Tage und unmögliche Staffeln ab', async () => {
    const { id } = world.veranstaltung
    await expect(
      admin.veranstaltung.verwaltungPatch({ id, data: { ende: new Date('2000-01-01') } })
    ).rejects.toThrow('Das Ende liegt vor dem Beginn')
    await expect(admin.veranstaltung.stornoPatch({ id, data: { ...storno, stornoNachBeginn: 101 } })).rejects.toThrow()
  })

  it('Übersicht zählt nur verwaltete Anmeldungen', async () => {
    const input = { veranstaltungId: world.veranstaltung.id }
    expect((await admin.veranstaltung.uebersicht(input)).plaetze.offen).toBe(2)
    const eigene = await leitung.veranstaltung.uebersicht(input)
    expect(eigene.plaetze.offen).toBe(1)
    expect(eigene.ausschreibungen.map(({ id }) => id)).toEqual([world.eigene.ausschreibung.id])
    await expect(teilnehmer.veranstaltung.uebersicht(input)).rejects.toMatchObject({ code: 'FORBIDDEN' })
  })
})

describe('Stammdaten', () => {
  const rolle = async (id: string) => (await prisma.account.findUniqueOrThrow({ where: { id } })).role

  it('Bezug einer Person zeigt nur erlaubte Anmeldungen, Konten nur ADMIN', async () => {
    const { eigene, fremde } = world
    const { personId } = eigene.anmeldung

    expect(await admin.person.bezug({ id: personId })).toMatchObject({
      anmeldungen: [{ id: eigene.anmeldung.id }],
      verwaltetVon: [{ id: eigene.teilnehmer.id }],
    })
    expect(await leitung.person.bezug({ id: personId })).toMatchObject({
      anmeldungen: [{ id: eigene.anmeldung.id }],
      eigenesKonto: null,
      verwaltetVon: [],
    })
    for (const caller of [leitung, teilnehmer, unbestaetigt]) {
      await expect(caller.person.bezug({ id: fremde.anmeldung.personId })).rejects.toMatchObject({ code: 'NOT_FOUND' })
    }
  })

  it('Personen führt nur ADMIN zusammen, die Anmeldungen bleiben erhalten', async () => {
    const bleibtId = world.eigene.teilnehmer.personId
    const doppeltId = world.eigene.anmeldung.personId
    await prisma.notfallkontakt.deleteMany({ where: { personId: { in: [bleibtId, doppeltId] } } })
    await prisma.notfallkontakt.create({
      data: { firstname: 'Kim', lastname: 'Muster', telefon: '0151 00000000', personId: doppeltId },
    })

    await expect(leitung.person.zusammenfuehren({ bleibtId, doppeltId })).rejects.toMatchObject({ code: 'FORBIDDEN' })
    await admin.person.zusammenfuehren({ bleibtId, doppeltId })

    expect(await prisma.person.findUnique({ where: { id: doppeltId } })).toBeNull()
    expect(
      await prisma.person.findUnique({ where: { id: bleibtId }, include: { anmeldungen: true, notfallkontakte: true } })
    ).toMatchObject({
      anmeldungen: [{ id: world.eigene.anmeldung.id }],
      notfallkontakte: [{ firstname: 'Kim' }],
    })
  })

  it('Personen mit zwei Konten oder doppelter Anmeldung bleiben getrennt', async () => {
    const { eigene, fremde } = world
    for (const [bleibtId, doppeltId] of [
      [eigene.leitung.personId, eigene.teilnehmer.personId],
      [eigene.anmeldung.personId, fremde.anmeldung.personId],
      [eigene.anmeldung.personId, eigene.anmeldung.personId],
    ] as const) {
      await expect(admin.person.zusammenfuehren({ bleibtId, doppeltId })).rejects.toMatchObject({ code: 'BAD_REQUEST' })
    }
    expect(await prisma.person.count({ where: { id: { in: [eigene.teilnehmer.personId, fremde.anmeldung.personId] } } })).toBe(2)
  })

  it('Eine Person anmelden geht nur in der eigenen Gliederung und nur einmal je Veranstaltung', async () => {
    const { eigene, fremde } = world
    const { personId } = eigene.leitung
    // In der Datenbank stehen auch Veranstaltungen anderer Tests
    const auswahl = async (caller: Caller) =>
      ids(
        (await caller.anmeldung.moeglicheAusschreibungen({ personId })).filter(
          ({ veranstaltung }) => veranstaltung.id === world.veranstaltung.id
        )
      )

    expect(await auswahl(admin)).toEqual(ids([eigene.ausschreibung, fremde.ausschreibung]))
    expect(await auswahl(leitung)).toEqual([eigene.ausschreibung.id])
    await expect(auswahl(fremdeLeitung)).rejects.toMatchObject({ code: 'NOT_FOUND' })
    await expect(auswahl(teilnehmer)).rejects.toMatchObject({ code: 'FORBIDDEN' })

    const anmelden = (caller: Caller, unterveranstaltungId: string) =>
      caller.anmeldung.verwaltungCreate({ personId, unterveranstaltungId })
    await expect(anmelden(leitung, fremde.ausschreibung.id)).rejects.toMatchObject({ code: 'NOT_FOUND' })
    await expect(anmelden(fremdeLeitung, fremde.ausschreibung.id)).rejects.toMatchObject({ code: 'NOT_FOUND' })

    const { id } = await anmelden(leitung, eigene.ausschreibung.id)
    expect(await prisma.anmeldung.findUnique({ where: { id } })).toMatchObject({
      status: 'OFFEN',
      accountId: eigene.leitung.id,
    })
    await expect(anmelden(admin, fremde.ausschreibung.id)).rejects.toMatchObject({ code: 'NOT_FOUND' })
    expect(await auswahl(admin)).toEqual([])
  })

  it('Eine Anmeldung ohne eigenes Konto sieht, wer die Person zuletzt angemeldet hat', async () => {
    const { anmeldung, ausschreibung, teilnehmer } = world.eigene
    await prisma.anmeldung.update({ where: { id: anmeldung.id }, data: { status: 'STORNIERT' } })
    const { id } = await leitung.anmeldung.verwaltungCreate({
      personId: anmeldung.personId,
      unterveranstaltungId: ausschreibung.id,
    })
    expect(await prisma.anmeldung.findUnique({ where: { id } })).toMatchObject({ accountId: teilnehmer.id })
  })

  it('Einen Account löschen lässt Anmeldungen und Anmeldelinks stehen', async () => {
    const { teilnehmer, leitung: verantwortlich, anmeldung, link } = world.eigene
    await expect(leitung.account.verwaltungRemove({ id: teilnehmer.id })).rejects.toMatchObject({ code: 'FORBIDDEN' })
    await admin.account.verwaltungRemove({ id: teilnehmer.id })
    await admin.account.verwaltungRemove({ id: verantwortlich.id })

    expect(await prisma.anmeldung.findUnique({ where: { id: anmeldung.id } })).toMatchObject({ accountId: null })
    expect(await prisma.anmeldungLink.findFirst({ where: { accessToken: link.accessToken } })).toMatchObject({
      createdById: null,
    })
    expect(await prisma.person.findUnique({ where: { id: teilnehmer.personId } })).not.toBeNull()
  })

  it('Den eigenen Account löscht niemand', async () => {
    await expect(admin.account.verwaltungRemove({ id: world.admin.id })).rejects.toMatchObject({ code: 'BAD_REQUEST' })
  })

  it('Ein Account zeigt weder Kennung noch Schlüssel', async () => {
    const account = await admin.account.verwaltungGet({ id: world.eigene.leitung.id })
    expect(account).toMatchObject({ mitIsc: false, zugriffe: [{ gliederung: { id: world.eigene.gliederungId } }] })
    for (const feld of ['dlrgOauthId', 'activationToken', 'password']) expect(account).not.toHaveProperty(feld)
    await expect(leitung.account.verwaltungGet({ id: world.eigene.leitung.id })).rejects.toMatchObject({
      code: 'FORBIDDEN',
    })
  })

  it('Einen Zugriff vergeben und entziehen ändert die Rolle nur, wenn es nötig ist', async () => {
    const { eigene, fremde } = world
    await admin.access.createForGliederung({ accountId: eigene.leitung.id, gliederungId: fremde.gliederungId })
    await admin.access.createForGliederung({ accountId: world.admin.id, gliederungId: fremde.gliederungId })
    expect(await rolle(world.admin.id)).toBe('ADMIN')

    const { zugriffe } = await admin.account.verwaltungGet({ id: eigene.leitung.id })
    expect(zugriffe).toHaveLength(2)
    await admin.access.requestGliederungAdminDecide({ requestId: zugriffe[0]!.id, decision: false })
    expect(await rolle(eigene.leitung.id)).toBe('GLIEDERUNG_ADMIN')
    await admin.access.requestGliederungAdminDecide({ requestId: zugriffe[1]!.id, decision: false })
    expect(await rolle(eigene.leitung.id)).toBe('USER')
  })

  it('Eine Gliederung zeigt Ausschreibungen und Verantwortliche, eine leere Domain wird entfernt', async () => {
    const id = world.eigene.gliederungId
    const daten = { name: 'Musterstadt', edv: '9912345' }
    await admin.gliederung.verwaltungPatch({ id, data: { ...daten, domain: 'musterstadt.example.org' } })
    expect(await admin.gliederung.verwaltungGet({ id })).toMatchObject({
      domain: 'musterstadt.example.org',
      ausschreibungen: [{ id: world.eigene.ausschreibung.id, bestaetigt: 0 }],
    })
    await admin.gliederung.verwaltungPatch({ id, data: { ...daten, domain: '' } })
    const { domain, verantwortliche } = await admin.gliederung.verwaltungGet({ id })
    expect(domain).toBeNull()
    expect(verantwortliche.map(({ account }) => account.id).sort()).toEqual(
      ids([world.eigene.leitung, world.unbestaetigt])
    )
    await expect(leitung.gliederung.verwaltungGet({ id })).rejects.toMatchObject({ code: 'FORBIDDEN' })
  })

  it('Ein verwendeter Ort lässt sich nicht löschen', async () => {
    const { ortId } = await prisma.veranstaltung.findUniqueOrThrow({ where: { id: world.veranstaltung.id } })
    const ort = ortId
      ? { id: ortId }
      : await prisma.ort.create({ data: { name: 'Testort', Veranstaltung: { connect: { id: world.veranstaltung.id } } } })
    await expect(admin.ort.verwaltungRemove({ id: ort.id })).rejects.toMatchObject({ code: 'BAD_REQUEST' })
    await prisma.veranstaltung.update({ where: { id: world.veranstaltung.id }, data: { ortId: null } })
    await expect(admin.ort.verwaltungRemove({ id: ort.id })).resolves.toEqual({ id: ort.id })
  })

  it('Die Suche zeigt Anmeldungen der eigenen Gliederung, Veranstaltungen nur ADMIN', async () => {
    const { eigene, fremde, veranstaltung } = world
    // Ohne Suchindex sucht die Datenbank
    const index = vi.spyOn(meilisearchClient, 'index').mockImplementation(() => {
      throw new Error('nicht erreichbar')
    })
    const person = await prisma.person.findUniqueOrThrow({ where: { id: eigene.anmeldung.personId } })
    const fremdePerson = await prisma.person.findUniqueOrThrow({ where: { id: fremde.anmeldung.personId } })
    await prisma.person.updateMany({
      where: { id: { in: [person.id, fremdePerson.id] } },
      data: { lastname: `Suchbeispiel-${veranstaltung.id}` },
    })

    const term = `suchbeispiel-${veranstaltung.id}`
    expect(ids((await admin.search.search({ term })).anmeldungen)).toEqual(ids([eigene.anmeldung, fremde.anmeldung]))
    expect(ids((await leitung.search.search({ term })).anmeldungen)).toEqual([eigene.anmeldung.id])
    expect(ids((await admin.search.search({ term })).personen)).toEqual(ids([person, fremdePerson]))
    expect(ids((await leitung.search.search({ term })).personen)).toEqual([person.id])
    expect(await unbestaetigt.search.search({ term })).toEqual({ personen: [], anmeldungen: [], veranstaltungen: [] })

    // Auch ein Treffer aus dem Index wird nur gezeigt, wenn die Person zur eigenen Gliederung gehört
    index.mockReturnValue({
      search: () => Promise.resolve({ hits: [{ id: fremdePerson.id }, { id: person.id }] }),
    } as unknown as ReturnType<typeof meilisearchClient.index>)
    expect((await admin.search.search({ term })).personen.map(({ id }) => id)).toEqual([fremdePerson.id, person.id])
    expect((await leitung.search.search({ term })).personen.map(({ id }) => id)).toEqual([person.id])
    await expect(teilnehmer.search.search({ term })).rejects.toMatchObject({ code: 'FORBIDDEN' })

    const suche = { term: veranstaltung.name }
    expect(ids((await admin.search.search(suche)).veranstaltungen)).toContain(veranstaltung.id)
    expect((await leitung.search.search(suche)).veranstaltungen).toEqual([])
    index.mockRestore()
  })
})
