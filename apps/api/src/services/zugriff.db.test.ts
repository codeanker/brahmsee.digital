import { beforeEach, describe, expect, it } from 'vitest'

import prisma from '../prisma.js'
import {
  callerFor,
  createAccount,
  createAnmeldung,
  createUnterveranstaltung,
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
  const anmelden = (unterveranstaltungId: string, gliederungId: string, extra: object = {}) =>
    ohneLogin.anmeldung.publicCreate({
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
      } as never,
      customFieldValues: [],
      ...extra,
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
    const landingSettings = { heroTitle: 'geändert' }
    await expect(
      leitung.unterveranstaltung.gliederungPatch({ id: fremde.ausschreibung.id, data, landingSettings })
    ).rejects.toMatchObject({ code: 'NOT_FOUND' })
    await expect(
      unbestaetigt.unterveranstaltung.gliederungPatch({ id: eigene.ausschreibung.id, data })
    ).rejects.toMatchObject({ code: 'NOT_FOUND' })
    await leitung.unterveranstaltung.gliederungPatch({ id: eigene.ausschreibung.id, data, landingSettings })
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
    const mitBild = (fileId: string) => ({ id, landingSettings: { addHeroImages: [{ name: 'Bild', fileId }] } })

    const fremdeDatei = await upload(fremde.leitung.id)
    const person = await prisma.person.findUniqueOrThrow({ where: { id: fremde.anmeldung.personId } })
    const foto = await upload(eigene.leitung.id)
    await prisma.person.update({ where: { id: person.id }, data: { photoId: foto.id } })

    for (const fileId of [fremdeDatei.id, foto.id]) {
      await expect(leitung.unterveranstaltung.gliederungPatch(mitDatei(fileId))).rejects.toMatchObject(ablehnung)
      await expect(leitung.unterveranstaltung.gliederungPatch(mitBild(fileId))).rejects.toMatchObject(ablehnung)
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
      () => leitung.customFields.get({ id: fremde.feld.id }),
      () => leitung.customFields.table({ entity: 'unterveranstaltung', entityId: fremde.ausschreibung.id, table: {} }),
      () => unbestaetigt.customFields.update({ fieldId: eigene.feld.id, data }),
    ]
    for (const aufruf of verboten) {
      await expect(aufruf()).rejects.toMatchObject({ code: 'NOT_FOUND' })
    }
    // Ein fremdes Feld lässt sich auch nicht über die eigene Ausschreibung löschen
    const eigen = { unterveranstaltungId: eigene.ausschreibung.id }
    await expect(leitung.customFields.unterveranstaltungDelete({ ...eigen, fieldId: fremde.feld.id })).rejects.toThrow()

    await leitung.customFields.unterveranstaltungCreate({ ...eigen, data })
    await leitung.customFields.update({ fieldId: eigene.feld.id, data })
    await leitung.customFields.unterveranstaltungOrder({ ...eigen, fields: [eigene.feld.id] })
    await expect(leitung.customFields.get({ id: veranstaltungsfeld.id })).resolves.toBeDefined()
    await leitung.customFields.unterveranstaltungDelete({ ...eigen, fieldId: eigene.feld.id })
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
  it('Das Passwort eines anderen Accounts ändert nur ADMIN', async () => {
    const neu = { password_old: '', password: 'Neues-Passwort-2026!', password_confirm: 'Neues-Passwort-2026!' }
    for (const { id } of [world.admin, world.fremde.leitung, world.eigene.teilnehmer]) {
      await expect(leitung.account.changePassword({ id, ...neu })).rejects.toMatchObject({ code: 'FORBIDDEN' })
    }
    await expect(admin.account.changePassword({ id: world.eigene.leitung.id, ...neu })).resolves.toBeUndefined()
  })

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

describe('Programm', () => {
  it('Vorschläge bekommt nur, wer Programmpunkte anlegen darf', async () => {
    await expect(leitung.program.searchResponsibles('')).rejects.toMatchObject({ code: 'FORBIDDEN' })
    await expect(leitung.program.searchLocation('')).rejects.toMatchObject({ code: 'FORBIDDEN' })
    await expect(admin.program.searchLocation('')).resolves.toBeDefined()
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
