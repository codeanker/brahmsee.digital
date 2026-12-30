import { beforeEach, describe, expect, it } from 'vitest'

import prisma from '../../prisma.js'
import { callerFor, createVeranstaltung, createWorld, type World } from '../../test/fixtures.js'

type Caller = Awaited<ReturnType<typeof callerFor>>

let world: World
let leitung: Caller
let teilnehmer: Caller
let unbestaetigt: Caller
let admin: Caller
let veranstaltungId: string

beforeEach(async () => {
  world = await createWorld()
  leitung = await callerFor(world.eigene.leitung)
  teilnehmer = await callerFor(world.eigene.teilnehmer)
  unbestaetigt = await callerFor(world.unbestaetigt)
  admin = await callerFor(world.admin)
  veranstaltungId = (await createVeranstaltung()).id
})

/** Pflichtangaben mit dem Meldezeitraum der Hauptveranstaltung */
async function angaben() {
  const { meldebeginn, meldeschluss } = await prisma.veranstaltung.findUniqueOrThrow({ where: { id: veranstaltungId } })
  return { veranstaltungId, meldebeginn, meldeschluss, maxTeilnehmende: 20, teilnahmegebuehr: 60_00 }
}

const seite = (id: string) =>
  prisma.unterveranstaltung.findUniqueOrThrow({
    where: { id },
    include: {
      landingSettings: { include: { miscellaneousItems: { orderBy: { position: 'asc' } } } },
      faqs: { include: { category: true }, orderBy: { position: 'asc' } },
    },
  })

describe('Vorlage für eine neue Ausschreibung', () => {
  it('nur für Verwaltende und nur zu sichtbaren Veranstaltungen', async () => {
    for (const caller of [teilnehmer, unbestaetigt]) {
      await expect(caller.unterveranstaltung.vorlage({ veranstaltungId })).rejects.toThrow()
    }
    await expect(admin.unterveranstaltung.vorlage({ veranstaltungId })).resolves.toMatchObject({ gliederung: null })

    await prisma.veranstaltung.update({ where: { id: veranstaltungId }, data: { entwurf: true } })
    await expect(leitung.unterveranstaltung.vorlage({ veranstaltungId })).rejects.toMatchObject({ code: 'NOT_FOUND' })
    await expect(admin.unterveranstaltung.vorlage({ veranstaltungId })).resolves.toBeDefined()
  })

  it('nennt die eigene Gliederung und die Plätze, die noch frei sind', async () => {
    const vorher = await leitung.unterveranstaltung.vorlage({ veranstaltungId: world.veranstaltung.id })
    expect(vorher.gliederung?.id).toBe(world.eigene.gliederungId)
    await prisma.anmeldung.updateMany({
      where: { unterveranstaltung: { veranstaltungId: world.veranstaltung.id } },
      data: { status: 'OFFEN' },
    })
    const nachher = await leitung.unterveranstaltung.vorlage({ veranstaltungId: world.veranstaltung.id })
    expect(nachher.freiePlaetze).toBeGreaterThanOrEqual(vorher.freiePlaetze)
    expect(nachher.freiePlaetze).toBe(nachher.veranstaltung.maxTeilnehmende)
  })
})

describe('Neue Ausschreibung', () => {
  it('ist ein Entwurf und hat den Kopf aus dem Formular', async () => {
    const kopf = { heroTitle: 'Ab ans Wasser', heroSubtitle: 'Vier Tage am See' }
    const { id } = await leitung.unterveranstaltung.gliederungCreate({ data: await angaben(), kopf })
    expect(await seite(id)).toMatchObject({
      veroeffentlicht: false,
      type: 'GLIEDERUNG',
      gliederungId: world.eigene.gliederungId,
      landingSettings: kopf,
    })
    await expect(leitung.unterveranstaltung.gliederungCreate({ data: await angaben() })).rejects.toMatchObject({
      code: 'BAD_REQUEST',
    })
  })

  it('übernimmt Gründe und Fragen der letzten eigenen Ausschreibung, nicht die einer anderen Gliederung', async () => {
    await prisma.faq.deleteMany({
      where: { category: { unterveranstaltung: { veranstaltungId: world.veranstaltung.id } } },
    })
    const schreiben = async (id: string, wer: string) => {
      await admin.unterveranstaltung.marketingPatch({
        id,
        data: { gruende: [{ title: `Grund ${wer}`, content: 'Text' }], faqVisible: true },
      })
      await prisma.faq.create({
        data: {
          question: `Frage ${wer}`,
          answer: 'Antwort',
          position: 0,
          unterveranstaltung: { connect: { id } },
          category: { create: { name: 'Packen', unterveranstaltungId: id } },
        },
      })
    }
    await schreiben(world.eigene.ausschreibung.id, 'eigene')
    await schreiben(world.fremde.ausschreibung.id, 'fremde')

    const { id } = await leitung.unterveranstaltung.gliederungCreate({ data: await angaben() })
    const neu = await seite(id)
    expect(neu.landingSettings?.miscellaneousItems.map(({ title }) => title)).toEqual(['Grund eigene'])
    expect(neu.landingSettings?.faqVisible).toBe(true)
    expect(neu.faqs.map(({ question, category }) => [question, category.name])).toEqual([['Frage eigene', 'Packen']])

    // Die Kopie ist eigenständig
    await prisma.faq.deleteMany({ where: { unterveranstaltung: { some: { id } } } })
    expect((await seite(world.eigene.ausschreibung.id)).faqs).toHaveLength(1)
  })

  it('legen Admins für jede Gliederung an', async () => {
    const data = { ...(await angaben()), gliederungId: world.fremde.gliederungId, type: 'GLIEDERUNG' as const }
    await expect(leitung.unterveranstaltung.verwaltungCreate({ data })).rejects.toMatchObject({ code: 'FORBIDDEN' })
    const { id } = await admin.unterveranstaltung.verwaltungCreate({ data })
    expect((await seite(id)).gliederungId).toBe(world.fremde.gliederungId)
  })
})

describe('Bereiche der Veranstaltung für Gliederungen', () => {
  it('Programm lesen, aber nicht ändern', async () => {
    const id = world.veranstaltung.id
    const punkt = {
      name: 'Lagerfeuer',
      location: 'Strand',
      responsible: 'Team',
      startingAt: world.veranstaltung.beginn,
      endingAt: world.veranstaltung.ende,
    }
    await prisma.programmPunkt.createMany({
      data: [id, veranstaltungId].map((veranstaltungId) => ({ ...punkt, veranstaltungId })),
    })
    await expect(leitung.program.list({ veranstaltungId: id })).resolves.toHaveLength(1)
    await expect(teilnehmer.program.list({ veranstaltungId: id })).rejects.toMatchObject({ code: 'FORBIDDEN' })
    await expect(
      leitung.program.create({ veranstaltungId: id, data: { ...punkt, description: '' } })
    ).rejects.toMatchObject({ code: 'FORBIDDEN' })

    await prisma.veranstaltung.update({ where: { id: veranstaltungId }, data: { entwurf: true } })
    await expect(leitung.program.list({ veranstaltungId })).resolves.toEqual([])
    await expect(admin.program.list({ veranstaltungId })).resolves.toHaveLength(1)
  })

  it('Personen nur aus dem eigenen Bereich', async () => {
    const { data } = await leitung.person.list({})
    const ids = data.map(({ id }) => id)
    expect(ids).toContain(world.eigene.anmeldung.person.id)
    expect(ids).not.toContain(world.fremde.anmeldung.person.id)
    const { gliederungen } = await leitung.person.filterOptions()
    expect(gliederungen.map(({ id }) => id)).not.toContain(world.fremde.gliederungId)
  })
})
