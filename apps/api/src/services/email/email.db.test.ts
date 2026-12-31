import { generateKeyPairSync, sign } from 'node:crypto'

import { beforeEach, describe, expect, it, vi } from 'vitest'

import config from '../../config.js'
import prisma from '../../prisma.js'
import { mailRouter } from '../../routes/mail/index.js'
import { callerFor, createAccount, createAnmeldung, createWorld, day, type World } from '../../test/fixtures.js'
import { sendMail, versende } from '../../util/mail.js'
import { baue, leereAuswahl, type Auswahl } from './inhalt.js'
import { erinnereAnFotos, meldeNeueAnmeldungen, versendeFaellige } from './planer.js'

type Caller = Awaited<ReturnType<typeof callerFor>>

let world: World
let admin: Caller
let leitung: Caller
let veranstaltungId: string
let bereich: { veranstaltungId: string }
let eigenerBereich: { unterveranstaltungId: string }

const verschickt = vi.mocked(versende)
const automatisch = vi.mocked(sendMail)

const daten = (auswahl: Partial<Auswahl> = {}) => ({
  betreff: 'Infos für {kinder}',
  vorschautext: '',
  titelbild: 'standard',
  programmhinweis: false,
  antwortAn: null,
  anhangIds: [],
  inhalt: baue.dokument(baue.absatz('Moin {vorname},'), baue.absatz('es geht um {kinderVoll}.'), baue.knopf('Tickets', 'TICKETS')),
  auswahl: { ...leereAuswahl, ...auswahl },
})

const personAendern = (anmeldungId: string, data: object) =>
  prisma.anmeldung.update({ where: { id: anmeldungId }, data: { person: { update: data } } })

const adressen = () => verschickt.mock.calls.flatMap(([mail]) => mail.to).sort()
const fertig = (id: string) =>
  vi.waitFor(async () => {
    const { stand } = await prisma.rundmail.findUniqueOrThrow({ where: { id } })
    expect(stand).toBe('GESENDET')
  }, 10_000)

async function schreibe(caller: Caller, wo: Parameters<Caller['email']['speichern']>[0]['bereich'], auswahl?: Partial<Auswahl>) {
  return (await caller.email.speichern({ bereich: wo, daten: daten(auswahl) })).id
}

beforeEach(async () => {
  verschickt.mockReset()
  automatisch.mockReset()
  automatisch.mockResolvedValue({} as never)
  // Andere Testdateien laufen gleichzeitig in derselben Datenbank, deshalb nur die eigenen aus dem vorigen Test
  if (veranstaltungId) await prisma.rundmail.deleteMany({ where: { veranstaltungId } })
  world = await createWorld()
  veranstaltungId = world.veranstaltung.id
  bereich = { veranstaltungId }
  eigenerBereich = { unterveranstaltungId: world.eigene.ausschreibung.id }
  admin = await callerFor(world.admin)
  leitung = await callerFor(world.eigene.leitung)
  await prisma.anmeldung.updateMany({ where: { unterveranstaltung: { veranstaltungId } }, data: { status: 'BESTAETIGT' } })
  await personAendern(world.eigene.anmeldung.id, { email: 'eigene@example.org' })
  await personAendern(world.fremde.anmeldung.id, { email: 'fremde@example.org' })
})

describe('Empfängerinnen und Empfänger', () => {
  it('erreicht als Landesverband alle, als Gliederung nur die eigenen', async () => {
    const auswahl = leereAuswahl
    const alle = await admin.email.empfaenger({ bereich, auswahl, programmhinweis: false })
    expect(alle.liste.map(({ email }) => email).sort()).toEqual(['eigene@example.org', 'fremde@example.org'])
    const eigene = await leitung.email.empfaenger({ bereich: eigenerBereich, auswahl, programmhinweis: false })
    expect(eigene.liste.map(({ email }) => email)).toEqual(['eigene@example.org'])
  })

  it('lässt sich von einer Gliederung nicht auf fremde Personen lenken', async () => {
    for (const auswahl of [
      { gliederungIds: [world.fremde.gliederungId] },
      { anmeldungIds: [world.fremde.anmeldung.id, world.eigene.anmeldung.id] },
      { gruppe: 'GLIEDERUNGEN' as const },
      { gruppe: 'CREW' as const },
    ]) {
      const { liste } = await leitung.email.empfaenger({
        bereich: eigenerBereich,
        auswahl: { ...leereAuswahl, ...auswahl },
        programmhinweis: false,
      })
      expect(liste.map(({ email }) => email).filter((email) => email !== 'eigene@example.org')).toEqual([])
    }
    await expect(schreibe(leitung, bereich)).rejects.toMatchObject({ code: 'FORBIDDEN' })
    await expect(schreibe(leitung, { unterveranstaltungId: world.fremde.ausschreibung.id })).rejects.toMatchObject({ code: 'NOT_FOUND' })
  })

  it('fasst Geschwister zusammen und nennt Personen ohne Adresse', async () => {
    const { id, gliederungId } = { id: world.eigene.ausschreibung.id, gliederungId: world.eigene.gliederungId }
    const [zweites, ohne] = await Promise.all([createAnmeldung(id, gliederungId), createAnmeldung(id, gliederungId)])
    await prisma.anmeldung.updateMany({ where: { id: { in: [zweites.id, ohne.id] } }, data: { status: 'BESTAETIGT' } })
    await personAendern(zweites.id, { email: 'Eigene@Example.org ', firstname: 'Ada' })
    await personAendern(ohne.id, { email: '', firstname: 'Ohne' })
    const ergebnis = await leitung.email.empfaenger({ bereich: eigenerBereich, auswahl: leereAuswahl, programmhinweis: false })
    expect(ergebnis).toMatchObject({ personen: 3, ohneAdresse: [{ name: 'Ohne Testkind' }] })
    expect(ergebnis.liste).toMatchObject([{ name: 'Ada und Kim Testkind', personen: 2, email: 'eigene@example.org' }])
  })

  it('filtert nach Foto und Alter', async () => {
    const zahl = async (auswahl: Partial<Auswahl>) =>
      (await admin.email.empfaenger({ bereich, auswahl: { ...leereAuswahl, ...auswahl }, programmhinweis: false })).personen
    expect(await zahl({ fotoFehlt: true })).toBe(0)
    await personAendern(world.eigene.anmeldung.id, { photo: { disconnect: true }, birthday: new Date('1990-01-01') })
    expect(await zahl({ fotoFehlt: true })).toBe(1)
    expect(await zahl({ alterBis: 17 })).toBe(1)
    expect(await zahl({ alterVon: 18 })).toBe(1)
  })

  it('schreibt nur an bestätigte Ansprechpersonen', async () => {
    const { liste } = await admin.email.empfaenger({
      bereich,
      auswahl: { ...leereAuswahl, gruppe: 'GLIEDERUNGEN' },
      programmhinweis: false,
    })
    expect(liste.map(({ email }) => email).sort()).toEqual([world.eigene.leitung.email, world.fremde.leitung.email].sort())
  })

  it('wählt nach Verpflegung nur mit dem passenden Recht aus', async () => {
    const rolle = await prisma.rolle.create({ data: { name: `Nur Mails ${veranstaltungId}`, geltung: 'VERANSTALTUNG', rechte: ['emails.bearbeiten', 'emails.senden'] } })
    const konto = await createAccount('GLIEDERUNG_ADMIN')
    await prisma.rollenvergabe.create({ data: { accountId: konto.id, rolleId: rolle.id, veranstaltungId } })
    const caller = await callerFor(konto)
    await expect(schreibe(caller, bereich, { intoleranz: 'GLUTEN' })).rejects.toMatchObject({ code: 'FORBIDDEN' })
    const { liste } = await caller.email.empfaenger({ bereich, auswahl: leereAuswahl, programmhinweis: false })
    expect(liste.map(({ email }) => email)).toEqual(['', ''])
  })
})

describe('Versand', () => {
  it('schickt jeder Adresse eine eigene E-Mail und trägt sie im Verlauf ein', async () => {
    const id = await schreibe(admin, bereich)
    await admin.email.senden({ id, geplantFuer: null })
    await fertig(id)
    expect(adressen()).toEqual(['eigene@example.org', 'fremde@example.org'])
    const [mail] = verschickt.mock.calls[0]!
    expect(mail.subject).toBe('Infos für Kim')
    expect(mail.text).toContain('Moin zusammen,')
    expect(mail.html).toContain('es geht um Kim Testkind.')
    await vi.waitFor(async () => {
      const verlauf = await admin.anmeldung.verlauf({ anmeldungId: world.eigene.anmeldung.id })
      expect(verlauf.filter((eintrag) => 'description' in eintrag && eintrag.description?.includes('Infos'))).toHaveLength(1)
    })
    await expect(admin.email.senden({ id, geplantFuer: null })).rejects.toMatchObject({ code: 'BAD_REQUEST' })
    await expect(admin.email.speichern({ id, bereich, daten: daten() })).rejects.toMatchObject({ code: 'BAD_REQUEST' })
    await expect(admin.email.entwurfRemove({ id })).rejects.toMatchObject({ code: 'BAD_REQUEST' })
  })

  it('schickt auch bei zwei gleichzeitigen Aufrufen nur einmal', async () => {
    const id = await schreibe(admin, bereich)
    await Promise.allSettled([admin.email.senden({ id, geplantFuer: null }), admin.email.senden({ id, geplantFuer: null })])
    await versendeFaellige()
    await fertig(id)
    expect(adressen()).toEqual(['eigene@example.org', 'fremde@example.org'])
  })

  it('verschickt Geplantes erst zum Termin und mit dem Stand von dann', async () => {
    const id = await schreibe(admin, bereich)
    const geplantFuer = new Date(Date.now() + day)
    await admin.email.senden({ id, geplantFuer })
    await versendeFaellige()
    expect(verschickt).not.toHaveBeenCalled()
    await prisma.anmeldung.update({ where: { id: world.fremde.anmeldung.id }, data: { status: 'STORNIERT' } })
    await versendeFaellige(new Date(Date.now() + 2 * day))
    await fertig(id)
    expect(adressen()).toEqual(['eigene@example.org'])
  })

  it('verschickt Geplantes nicht, wenn das Recht inzwischen fehlt', async () => {
    const id = await schreibe(leitung, eigenerBereich)
    await leitung.email.senden({ id, geplantFuer: new Date(Date.now() + day) })
    await prisma.gliederungToAccount.deleteMany({ where: { accountId: world.eigene.leitung.id } })
    await versendeFaellige(new Date(Date.now() + 2 * day))
    expect(verschickt).not.toHaveBeenCalled()
    expect(await prisma.rundmail.findUniqueOrThrow({ where: { id } })).toMatchObject({ stand: 'ENTWURF' })
  })

  it('zeigt gescheiterte Adressen und sendet nach der Korrektur noch einmal', async () => {
    verschickt.mockImplementation(({ to }) =>
      to[0] === 'eigene@example.org' ? Promise.reject(new Error('550 5.1.1 user unknown')) : Promise.resolve()
    )
    const id = await schreibe(admin, bereich)
    await admin.email.senden({ id, geplantFuer: null })
    await fertig(id)
    const [fehler] = await admin.email.nichtZugestellt({ id })
    expect(fehler).toMatchObject({ email: 'eigene@example.org', grund: 'Adresse gibt es nicht' })
    expect((await admin.email.get({ id })).zustellung).toMatchObject({ stand: 'FEHLER', fehler: 1, adressen: 2 })

    const empfaengerId = fehler!.id
    await expect(leitung.email.adresseAendern({ empfaengerId, email: 'neu@example.org' })).rejects.toMatchObject({ code: 'NOT_FOUND' })
    await admin.email.adresseAendern({ empfaengerId, email: 'Neu@example.org' })
    verschickt.mockReset()
    await admin.email.nochmalSenden({ id })
    await fertig(id)
    expect(adressen()).toEqual(['neu@example.org'])
    const { person } = await prisma.anmeldung.findUniqueOrThrow({ where: { id: world.eigene.anmeldung.id }, select: { person: true } })
    expect(person.email).toBe('neu@example.org')
  })

  it('lässt Hinweise zum Programm bei abgeschalteten Benachrichtigungen weg', async () => {
    const { teilnehmer, anmeldung } = world.eigene
    await personAendern(anmeldung.id, { email: teilnehmer.email })
    await (await callerFor(teilnehmer)).account.benachrichtigungen({ aktiv: false })
    const abfrage = (programmhinweis: boolean) => leitung.email.empfaenger({ bereich: eigenerBereich, auswahl: leereAuswahl, programmhinweis })
    expect(await abfrage(true)).toMatchObject({ abbestellt: 1, liste: [] })
    expect((await abfrage(false)).liste).toHaveLength(1)
  })
})

describe('Rechte', () => {
  it('zeigt einer Gliederung nur eigene E-Mails und die des Landesverbands zum Lesen', async () => {
    const vomLand = await schreibe(admin, bereich)
    const vonFremden = await schreibe(await callerFor(world.fremde.leitung), { unterveranstaltungId: world.fremde.ausschreibung.id })
    const eigene = await schreibe(leitung, eigenerBereich)
    const { data } = await leitung.email.table({ filter: { bereich: eigenerBereich }, orderBy: [] })
    expect(data.map(({ id }) => id)).toEqual([eigene])
    for (const id of [vomLand, vonFremden]) {
      await expect(leitung.email.get({ id })).rejects.toMatchObject({ code: 'NOT_FOUND' })
      await expect(leitung.email.senden({ id, geplantFuer: null })).rejects.toMatchObject({ code: 'NOT_FOUND' })
      await expect(leitung.email.testSenden({ id })).rejects.toMatchObject({ code: 'NOT_FOUND' })
      await expect(leitung.email.entwurfRemove({ id })).rejects.toMatchObject({ code: 'NOT_FOUND' })
    }
    const unterveranstaltungId = world.eigene.ausschreibung.id
    expect(await leitung.email.vomLandesverband({ unterveranstaltungId })).toEqual([])
    await admin.email.senden({ id: vomLand, geplantFuer: null })
    await fertig(vomLand)
    expect(await leitung.email.vomLandesverband({ unterveranstaltungId })).toMatchObject([{ id: vomLand }])
    const { html } = await leitung.email.vomLandesverbandGet({ unterveranstaltungId, id: vomLand })
    expect(html).toContain('Kim Testkind')
  })

  it('lässt Vorlagen nur die Plattform und das Aussehen nur die Veranstaltung ändern', async () => {
    const { betreff, vorschautext, titelbild, programmhinweis, inhalt } = daten()
    const rest = { betreff, vorschautext, titelbild, programmhinweis, inhalt, name: 'Neu', beschreibung: '' }
    await expect(leitung.email.vorlageSpeichern({ daten: rest })).rejects.toMatchObject({ code: 'FORBIDDEN' })
    const { id } = await admin.email.vorlageSpeichern({ daten: rest })
    expect((await leitung.email.vorlagen()).vorlagen.some((eintrag) => eintrag.id === id)).toBe(true)
    await admin.email.vorlageRemove({ id })
    await expect(leitung.email.aussehen({ veranstaltungId })).rejects.toMatchObject({ code: 'FORBIDDEN' })
    await expect(leitung.email.automatischPatch({ veranstaltungId, anlass: 'FOTO_FEHLT', aktiv: false })).rejects.toMatchObject({ code: 'FORBIDDEN' })
  })
})

describe('Automatische E-Mails', () => {
  const anlaesse = () => automatisch.mock.calls.map(([{ categories }]) => categories[1])

  it('bestätigt mit eigenem Text und lässt sich abschalten', async () => {
    const anmeldungId = world.eigene.anmeldung.id
    await prisma.anmeldung.update({ where: { id: anmeldungId }, data: { status: 'OFFEN' } })
    const text = { betreff: 'Hurra {kinder}', inhalt: baue.dokument(baue.absatz('Kim fährt mit.'), baue.ticket()) }
    await admin.email.automatischPatch({ veranstaltungId, anlass: 'ANMELDUNG_BESTAETIGT', text })
    await leitung.anmeldung.verwaltungAnnehmen({ anmeldungId })
    expect(automatisch.mock.calls[0]![0]).toMatchObject({ to: 'eigene@example.org', subject: 'Hurra Kim' })

    automatisch.mockClear()
    await admin.email.automatischPatch({ veranstaltungId, anlass: 'ANMELDUNG_ABGELEHNT', aktiv: false })
    await prisma.anmeldung.update({ where: { id: anmeldungId }, data: { status: 'OFFEN' } })
    await leitung.anmeldung.verwaltungAblehnen({ anmeldungId, begruendung: 'Voll' })
    expect(automatisch).not.toHaveBeenCalled()
  })

  it('nimmt nur Platzhalter an, die es bei dem Anlass gibt', async () => {
    const text = { betreff: 'Foto', inhalt: baue.dokument(baue.absatz('{betrag}')) }
    await expect(admin.email.automatischPatch({ veranstaltungId, anlass: 'FOTO_FEHLT', text })).rejects.toMatchObject({ code: 'BAD_REQUEST' })
  })

  it('erinnert 14 und 7 Tage vor dem Meldeschluss je einmal an das Foto', async () => {
    const { ausschreibung, anmeldung } = world.eigene
    await personAendern(anmeldung.id, { photo: { disconnect: true } })
    await prisma.unterveranstaltung.update({ where: { id: ausschreibung.id }, data: { meldeschluss: new Date(Date.now() + 20 * day) } })
    const in6 = new Date(Date.now() + 6 * day)
    await erinnereAnFotos()
    expect(anlaesse()).toEqual([])
    await erinnereAnFotos(in6)
    await erinnereAnFotos(in6)
    expect(anlaesse()).toEqual(['foto_fehlt'])
    expect(automatisch.mock.calls[0]![0].text).toContain(`accessToken=${anmeldung.accessToken}`)
    await erinnereAnFotos(new Date(Date.now() + 13 * day))
    expect(anlaesse()).toHaveLength(2)
  })

  it('nennt neue Anmeldungen einmal am Tag, wenn es eingeschaltet ist', async () => {
    await prisma.anmeldung.update({ where: { id: world.eigene.anmeldung.id }, data: { status: 'OFFEN' } })
    await meldeNeueAnmeldungen()
    expect(automatisch).not.toHaveBeenCalled()
    await admin.email.automatischPatch({ veranstaltungId, anlass: 'NEUE_ANMELDUNG', aktiv: true })
    await meldeNeueAnmeldungen()
    await meldeNeueAnmeldungen()
    expect(automatisch.mock.calls.map(([{ to }]) => to)).toEqual([world.eigene.leitung.email])
  })
})

describe('Meldungen zur Zustellung', () => {
  const { publicKey, privateKey } = generateKeyPairSync('ec', { namedCurve: 'prime256v1' })

  async function melde(ereignisse: object[], schluessel = privateKey) {
    const inhalt = JSON.stringify(ereignisse)
    const zeit = String(Math.floor(Date.now() / 1000))
    return mailRouter.request('/zustellung', {
      method: 'POST',
      body: inhalt,
      headers: {
        'X-Twilio-Email-Event-Webhook-Timestamp': zeit,
        'X-Twilio-Email-Event-Webhook-Signature': sign('sha256', Buffer.from(zeit + inhalt), schluessel).toString('base64'),
      },
    })
  }

  it('nimmt nur unterschriebene Meldungen an', async () => {
    const id = await schreibe(leitung, eigenerBereich)
    await leitung.email.senden({ id, geplantFuer: null })
    await fertig(id)
    const { id: empfaengerId } = await prisma.rundmailEmpfaenger.findFirstOrThrow({ where: { rundmailId: id } })
    const stand = async () => (await leitung.email.get({ id })).zustellung.stand
    const zugestellt = [{ event: 'delivered', empfaengerId }]

    expect((await melde(zugestellt)).status).toBe(404)
    config.mail.webhookKey = publicKey.export({ format: 'der', type: 'spki' }).toString('base64')
    try {
      expect((await melde(zugestellt, generateKeyPairSync('ec', { namedCurve: 'prime256v1' }).privateKey)).status).toBe(403)
      expect(await stand()).toBe('GESENDET')
      expect((await melde(zugestellt)).status).toBe(204)
      expect(await stand()).toBe('ZUGESTELLT')
      await melde([{ event: 'bounce', empfaengerId, reason: '552 5.2.2 mailbox full' }, { event: 'open' }])
      expect(await leitung.email.nichtZugestellt({ id })).toMatchObject([{ grund: 'Postfach voll' }])
    } finally {
      config.mail.webhookKey = ''
    }
  })
})

describe('Bilder', () => {
  it('sind nur ohne Login abrufbar, wenn sie für E-Mails gedacht sind', async () => {
    const { photoId } = world.eigene.anmeldung.person
    expect((await mailRouter.request(`/bild/${photoId}`)).status).toBe(404)
    await expect(admin.email.bildAnlegen({ fileId: photoId! })).rejects.toMatchObject({ code: 'BAD_REQUEST' })
    const html = await prisma.file.create({ data: { provider: 'LOCAL', key: `x${veranstaltungId}`, uploaded: true, mimetype: 'text/html', uploadedById: world.admin.id } })
    await expect(admin.email.bildAnlegen({ fileId: html.id })).rejects.toMatchObject({ code: 'BAD_REQUEST' })
  })
})
