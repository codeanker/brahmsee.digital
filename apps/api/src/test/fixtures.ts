import type { AccountStatus, Prisma, Role } from '@prisma/client'
import { randomUUID } from 'node:crypto'

import { signAccount, type TokenAccount } from '../authentication.js'
import { createContext } from '../context.js'
import { appRouter } from '../index.js'
import prisma from '../prisma.js'

export const day = 24 * 60 * 60 * 1000

export async function createGliederung(name: string) {
  return prisma.gliederung.create({ data: { name, edv: randomUUID(), domain: 'example.org' } })
}

export async function createAccount(
  role: Role,
  options: { gliederungId?: string; confirmed?: boolean; status?: AccountStatus } = {}
) {
  const { gliederungId, confirmed = true, status = 'AKTIV' } = options
  const email = `${randomUUID()}@example.org`
  return prisma.account.create({
    data: {
      email,
      role,
      zugang: role === 'USER' ? 'TEILNEHMEND' : 'VERWALTUNG',
      status,
      person: { create: { firstname: 'Test', lastname: role, email, telefon: '', gliederungId } },
      GliederungToAccount:
        role === 'GLIEDERUNG_ADMIN' && gliederungId
          ? {
              create: {
                gliederungId,
                role: 'DELEGATIONSLEITER',
                createdAt: new Date(),
                confirmedByGliederung: confirmed,
                confirmByGliederungToken: confirmed ? null : randomUUID(),
              },
            }
          : undefined,
    },
  })
}

export async function createVeranstaltung() {
  return prisma.veranstaltung.create({
    data: {
      name: `Testlager ${randomUUID()}`,
      beginn: new Date(Date.now() + 60 * day),
      ende: new Date(Date.now() + 63 * day),
      meldebeginn: new Date(Date.now() - 10 * day),
      meldeschluss: new Date(Date.now() + 10 * day),
      maxTeilnehmende: 100,
      teilnahmegebuehr: 50_00,
      fotoAbfragen: true,
      hostname: { create: { hostname: 'example.org' } },
      customFields: { create: { name: 'Feld der Veranstaltung', type: 'BASIC_INPUT' } },
    },
    include: { customFields: true },
  })
}

export async function createUnterveranstaltung(
  veranstaltungId: string,
  gliederungId: string,
  data: Partial<Prisma.UnterveranstaltungUncheckedCreateInput> = {}
) {
  return prisma.unterveranstaltung.create({
    data: {
      veranstaltungId,
      gliederungId,
      maxTeilnehmende: 50,
      teilnahmegebuehr: 50_00,
      veroeffentlicht: true,
      meldebeginn: new Date(Date.now() - 10 * day),
      meldeschluss: new Date(Date.now() + 10 * day),
      customFields: { create: { name: 'Feld der Ausschreibung', type: 'BASIC_INPUT' } },
      landingSettings: {
        create: { heroTitle: 'Titel', heroSubtitle: '', eventDetailsTitle: '', eventDetailsContent: '' },
      },
      ...data,
    },
    include: { customFields: true },
  })
}

export async function createAnmeldung(unterveranstaltungId: string, gliederungId: string, accountId?: string) {
  return prisma.anmeldung.create({
    data: {
      unterveranstaltung: { connect: { id: unterveranstaltungId } },
      account: accountId ? { connect: { id: accountId } } : undefined,
      accessToken: randomUUID(),
      status: 'OFFEN',
      person: {
        create: {
          firstname: 'Kim',
          lastname: 'Testkind',
          email: 'kim@example.org',
          telefon: '000',
          birthday: new Date('2014-05-01'),
          gliederung: { connect: { id: gliederungId } },
          notfallkontakte: { create: { firstname: 'Toni', lastname: 'Testkind', telefon: '000' } },
          photo: {
            create: { provider: 'LOCAL', key: randomUUID(), uploaded: true, mimetype: 'image/png', filename: 'foto.png' },
          },
        },
      },
    },
    include: { person: true },
  })
}

/**
 * Eine Veranstaltung mit den Ausschreibungen zweier Gliederungen und je einem Account mit passender Rolle.
 */
export async function createWorld() {
  const [eigene, fremde] = await Promise.all([createGliederung('Musterstadt'), createGliederung('Beispielhausen')])
  const veranstaltung = await createVeranstaltung()

  async function createSide(gliederungId: string) {
    const leitung = await createAccount('GLIEDERUNG_ADMIN', { gliederungId })
    const teilnehmer = await createAccount('USER', { gliederungId })
    const ausschreibung = await createUnterveranstaltung(veranstaltung.id, gliederungId)
    const anmeldung = await createAnmeldung(ausschreibung.id, gliederungId, teilnehmer.id)
    const link = await prisma.anmeldungLink.create({
      data: { unterveranstaltungId: ausschreibung.id, accessToken: randomUUID(), createdById: leitung.id },
    })
    const faq = await prisma.faq.create({
      data: {
        question: 'Wann?',
        answer: 'Im Sommer',
        unterveranstaltung: { connect: { id: ausschreibung.id } },
        category: { create: { name: `Allgemein ${gliederungId}`, unterveranstaltungId: ausschreibung.id } },
      },
      include: { category: true },
    })
    return { gliederungId, leitung, teilnehmer, ausschreibung, feld: ausschreibung.customFields[0]!, anmeldung, link, faq }
  }

  return {
    veranstaltung,
    veranstaltungsfeld: veranstaltung.customFields[0]!,
    admin: await createAccount('ADMIN'),
    // hat Zugriff auf die eigene Gliederung angefragt, aber noch nicht bekommen
    unbestaetigt: await createAccount('GLIEDERUNG_ADMIN', { gliederungId: eigene.id, confirmed: false }),
    eigene: await createSide(eigene.id),
    fremde: await createSide(fremde.id),
  }
}

export type World = Awaited<ReturnType<typeof createWorld>>

export function tokenFor(account: TokenAccount) {
  return signAccount(account)
}

/**
 * Ruft die API so auf wie ein Request mit dem Token des Accounts, ohne Account wie ein öffentlicher Besuch.
 */
export async function callerFor(account?: TokenAccount) {
  const headers = new Headers({ authorization: account ? `Bearer ${tokenFor(account)}` : '' })
  const req = new Request('http://localhost/api/trpc', { headers })
  return appRouter.createCaller(await createContext({ req, resHeaders: new Headers(), info: {} as never }))
}
