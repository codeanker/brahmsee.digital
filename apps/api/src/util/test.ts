import { randomUUID } from 'node:crypto'

import { AccountStatus, GliederungAccountRole, Role } from '@prisma/client'

import { hashPassword } from '@codeanker/authentication'
import { dayjs } from '@codeanker/helpers'

import prisma from '../prisma.js'
import { hashLoginCode } from '../authentication.js'
import { neuesGeheimnis, totpCode } from '../services/authentication/totp.js'
import { erneuereCodes } from '../services/authentication/zweiterFaktor.js'
import { baue, leereAuswahl } from '../services/email/inhalt.js'

import { testAccounts, testPassword, type TestAccount } from './testAccounts.js'
import { entschluesseln, verschluesseln } from './verschluesselung.js'

export { testAccounts, testPassword, type TestAccount } from './testAccounts.js'
export { testDatabaseUrl } from './testDatabase.js'
export { default as prisma } from '../prisma.js'

/** Feste Namen, auf die sich die Tests beziehen. Alle Angaben sind erfunden. */
export const testNamen = {
  veranstaltung: 'Sommerlager am Testsee',
  vergangeneVeranstaltung: 'Winterlager am Testsee',
  ort: 'Waldheim Testsee',
  gliederung: 'Ortsgruppe Musterstadt',
  fremdeGliederung: 'Ortsgruppe Beispielhausen',
  programmpunkt: 'Lagerfeuer am Steg',
  zelttyp: 'Testzelt 10',
} as const

/** Ersetzt den zuletzt verschickten Code durch einen bekannten. */
export async function setLoginCode(email: string, code: string) {
  const { id, accountId } = await prisma.loginCode.findFirstOrThrow({
    where: { account: { email } },
    orderBy: { createdAt: 'desc' },
  })
  await prisma.loginCode.update({ where: { id }, data: { hash: hashLoginCode(accountId, code) } })
}

/** Verbindet den Account mit einer App, deren Codes nur der Test kennt, siehe appCode */
async function verbindeTestApp(accountId: string) {
  await prisma.zweiterFaktor.create({
    data: { accountId, art: 'APP', geheimnis: verschluesseln(`totp:${accountId}`, neuesGeheimnis()) },
  })
}

/** Der Code, den die App des Accounts gerade zeigt. Er gilt auch, wenn der Test ihn eben schon benutzt hat. */
export async function appCode(email: string) {
  const { id, accountId, geheimnis } = await prisma.zweiterFaktor.findFirstOrThrow({ where: { art: 'APP', account: { email } } })
  await prisma.zweiterFaktor.update({ where: { id }, data: { letzterSchritt: 0 } })
  return totpCode(entschluesseln(`totp:${accountId}`, geheimnis!))
}

/** Neue Wiederherstellungscodes im Klartext */
export const testWiederherstellungscodes = (accountId: string) => prisma.$transaction((tx) => erneuereCodes(tx, accountId))

export { totpCode } from '../services/authentication/totp.js'

export async function createTestAccount({
  role,
  gliederungId,
  verwaltung = role !== Role.USER,
  zweiterFaktor = verwaltung,
  ...person
}: {
  email: string
  firstname: string
  lastname: string
  role: Role
  gliederungId?: string
  /** Meldet sich mit Passwort an, bei USER für Personen mit einer Rolle in einer Veranstaltung */
  verwaltung?: boolean
  /** Mit verbundener App, sonst beginnt der erste Login mit dem Einrichten */
  zweiterFaktor?: boolean
}) {
  const account = await prisma.account.create({
    data: {
      email: person.email,
      password: verwaltung ? await hashPassword(testPassword) : null,
      zugang: verwaltung ? 'VERWALTUNG' : 'TEILNEHMEND',
      activatedAt: new Date(),
      status: AccountStatus.AKTIV,
      role,
      person: {
        create: { ...person, telefon: '+49 4300 000000', birthday: new Date('1990-05-17'), gliederungId },
      },
      GliederungToAccount:
        role === Role.GLIEDERUNG_ADMIN && gliederungId
          ? {
              create: {
                createdAt: new Date(),
                gliederungId,
                role: GliederungAccountRole.DELEGATIONSLEITER,
                confirmedAt: new Date(),
                confirmedByGliederung: true,
              },
            }
          : undefined,
    },
  })
  if (zweiterFaktor) await verbindeTestApp(account.id)
  return account
}

/**
 * Füllt eine leere Testdatenbank mit einem kleinen, festen Datenbestand:
 * zwei Gliederungen mit je einer Ausschreibung und Anmeldungen, dazu ein Account je Rolle.
 */
export async function seedTestData() {
  const [gliederung, fremdeGliederung] = await Promise.all([
    prisma.gliederung.create({ data: { name: testNamen.gliederung, edv: '9900001' } }),
    prisma.gliederung.create({ data: { name: testNamen.fremdeGliederung, edv: '9900002' } }),
  ])

  const account = (name: TestAccount, role: Role, gliederungId?: string, verwaltung?: boolean) =>
    createTestAccount({ ...testAccounts[name], role, gliederungId, verwaltung })
  const [admin, gliederungAdmin, fremderAdmin, teilnehmer, anmeldebuero, crew] = await Promise.all([
    account('admin', Role.ADMIN),
    account('gliederung', Role.GLIEDERUNG_ADMIN, gliederung.id),
    account('fremdeGliederung', Role.GLIEDERUNG_ADMIN, fremdeGliederung.id),
    account('teilnehmer', Role.USER, gliederung.id),
    account('anmeldebuero', Role.USER, undefined, true),
    account('crew', Role.USER, gliederung.id),
  ])

  const ort = await prisma.ort.create({
    data: {
      name: testNamen.ort,
      address: { create: { street: 'Seeweg', streetNumber: '1', zip: '24999', city: 'Testdorf', country: 'DE' } },
    },
  })
  const hostname = await prisma.hostname.create({ data: { hostname: 'localhost:8181' } })

  const beginn = dayjs().add(2, 'month').startOf('day')
  const veranstaltung = await prisma.veranstaltung.create({
    data: {
      name: testNamen.veranstaltung,
      beginn: beginn.toDate(),
      ende: beginn.add(4, 'day').toDate(),
      meldebeginn: dayjs().subtract(1, 'month').toDate(),
      meldeschluss: beginn.subtract(2, 'week').toDate(),
      maxTeilnehmende: 100,
      teilnahmegebuehr: 95_00,
      fotoAbfragen: true,
      beschreibung: '<p>Eine erfundene Veranstaltung für die Tests.</p>',
      teilnahmeBedingungenPublic: '<p>Öffentliche Testbedingungen</p>',
      teilnahmeBedingungen: '<p>Interne Testbedingungen</p>',
      datenschutz: '<p>Testhinweise zum Datenschutz</p>',
      zielgruppe: 'Kinder von 8 bis 12 Jahren',
      ortId: ort.id,
      hostnameId: hostname.id,
      programmPunkte: {
        create: {
          name: testNamen.programmpunkt,
          location: 'Steg',
          responsible: 'Crew',
          startingAt: beginn.hour(19).toDate(),
          endingAt: beginn.hour(21).toDate(),
        },
      },
      mahlzeiten: { create: { type: 'ABENDESSEN', date: new Date(`${beginn.format('YYYY-MM-DD')}T00:00:00Z`) } },
    },
  })
  await prisma.rollenvergabe.create({
    data: {
      account: { connect: { id: anmeldebuero.id } },
      rolle: { connect: { name: 'Anmeldebüro' } },
      veranstaltung: { connect: { id: veranstaltung.id } },
    },
  })
  const vergangenerBeginn = dayjs().subtract(10, 'month').startOf('day')
  const { id: vergangeneId } = await prisma.veranstaltung.create({
    data: {
      name: testNamen.vergangeneVeranstaltung,
      beginn: vergangenerBeginn.toDate(),
      ende: vergangenerBeginn.add(2, 'day').toDate(),
      meldebeginn: vergangenerBeginn.subtract(3, 'month').toDate(),
      meldeschluss: vergangenerBeginn.subtract(1, 'month').toDate(),
      maxTeilnehmende: 40,
      teilnahmegebuehr: 50_00,
      ortId: ort.id,
      hostnameId: hostname.id,
    },
  })

  const ausschreibung = (gliederungId: string, beschreibung: string) =>
    prisma.unterveranstaltung.create({
      data: {
        veranstaltungId: veranstaltung.id,
        gliederungId,
        beschreibung,
        veroeffentlicht: true,
        maxTeilnehmende: 20,
        teilnahmegebuehr: 99_00,
        meldebeginn: veranstaltung.meldebeginn,
        meldeschluss: veranstaltung.meldeschluss,
        bedingungen: '<p>Bedingungen der Gliederung</p>',
      },
    })
  const [eigeneAusschreibung, fremdeAusschreibung] = await Promise.all([
    ausschreibung(gliederung.id, 'Mit Musterstadt zum Testsee'),
    ausschreibung(fremdeGliederung.id, 'Mit Beispielhausen zum Testsee'),
  ])

  const anmeldung = (
    unterveranstaltungId: string,
    gliederungId: string,
    firstname: string,
    status: 'OFFEN' | 'BESTAETIGT',
    accountId?: string
  ) =>
    prisma.anmeldung.create({
      data: {
        unterveranstaltung: { connect: { id: unterveranstaltungId } },
        status,
        account: accountId ? { connect: { id: accountId } } : undefined,
        person: {
          create: {
            firstname,
            lastname: 'Testkind',
            email: `${firstname.toLowerCase()}@e2e.example.org`,
            telefon: '+49 4300 000001',
            birthday: dayjs().subtract(10, 'year').toDate(),
            gliederung: { connect: { id: gliederungId } },
          },
        },
      },
    })
  const [eigeneAnmeldung, offeneAnmeldung, fremdeAnmeldung] = await Promise.all([
    anmeldung(eigeneAusschreibung.id, gliederung.id, 'Momo', 'BESTAETIGT', teilnehmer.id),
    anmeldung(eigeneAusschreibung.id, gliederung.id, 'Pelle', 'OFFEN'),
    anmeldung(fremdeAusschreibung.id, fremdeGliederung.id, 'Ylvi', 'OFFEN'),
  ])

  await prisma.anmeldung.update({
    where: { id: eigeneAnmeldung.id },
    data: { mahlzeiten: { connect: await prisma.mahlzeit.findMany({ where: { veranstaltung: { id: veranstaltung.id } } }) } },
  })
  await prisma.zeltbestand.create({
    data: {
      anzahl: 2,
      gliederung: { connect: { id: gliederung.id } },
      zelttyp: { create: { name: testNamen.zelttyp, plaetze: 10, flaeche: 23.7, gewicht: 71 } },
    },
  })

  await seedAbrechnungen(vergangeneId, gliederung.id, crew)

  // Je ein Entwurf vom Landesverband und von der Gliederung
  await prisma.rundmail.createMany({
    data: [undefined, gliederung.id].map((gliederungId) => ({
      veranstaltungId: veranstaltung.id,
      gliederungId,
      betreff: gliederungId ? 'Treffpunkt der Gliederung' : 'Infos vom Landesverband',
      inhalt: baue.dokument(baue.absatz('Moin {vorname},'), baue.absatz('bald geht es los.')) as object,
      auswahl: leereAuswahl as object,
    })),
  })

  // Noch nicht angemeldet, damit sich das Anmelden durch die Verwaltung prüfen lässt
  await prisma.person.create({
    data: {
      firstname: 'Milo',
      lastname: 'Testkind',
      email: 'milo@e2e.example.org',
      telefon: '+49 4300 000001',
      birthday: dayjs().subtract(9, 'year').toDate(),
      essgewohnheit: 'OMNIVOR',
      gliederungId: gliederung.id,
    },
  })

  return {
    accounts: { admin, gliederung: gliederungAdmin, fremdeGliederung: fremderAdmin, teilnehmer, anmeldebuero, crew },
    gliederung,
    fremdeGliederung,
    ort,
    veranstaltung,
    eigeneAusschreibung,
    fremdeAusschreibung,
    eigeneAnmeldung,
    offeneAnmeldung,
    fremdeAnmeldung,
  }
}

/** Ein Crewmitglied mit Freigabe, eingereichten Reisekosten und einem Beleg, dazu ein Abrechnungslauf */
async function seedAbrechnungen(veranstaltungId: string, gliederungId: string, crew: { id: string; personId: string }) {
  const { beginn, ende, meldebeginn, meldeschluss } = await prisma.veranstaltung.findUniqueOrThrow({ where: { id: veranstaltungId } })
  const beleg = (filename: string) =>
    ({
      von: { connect: { id: crew.id } },
      datei: { create: { provider: 'LOCAL', key: randomUUID(), uploaded: false, mimetype: 'application/pdf', filename } },
    }) as const
  const anmeldung = await prisma.anmeldung.create({
    data: {
      status: 'BESTAETIGT',
      person: { connect: { id: crew.personId } },
      unterveranstaltung: {
        create: { type: 'CREW', maxTeilnehmende: 20, teilnahmegebuehr: 0, meldebeginn, meldeschluss, veranstaltungId, gliederungId },
      },
    },
  })
  await prisma.reisekostenfreigabe.create({
    data: {
      anmeldungId: anmeldung.id,
      hinfahrtAm: beginn,
      rueckfahrtAm: ende,
      weitereFahrten: true,
      gesendetAm: ende,
      abrechnungen: {
        create: {
          art: 'BAHN',
          stand: 'EINGEREICHT',
          betrag: 46_80,
          eingereichtAm: ende,
          fahrten: {
            create: {
              hinAm: beginn,
              orte: ['Musterstadt', 'Testdorf'].map((ort) => ({ text: ort, ort, lat: null, lon: null })),
              rechnung: [],
              betrag: 46_80,
              beleg: { create: beleg('fahrkarte.pdf') },
            },
          },
        },
      },
    },
  })
  await prisma.beleg.create({ data: { ...beleg('quittung.pdf'), notiz: 'Bastelmaterial' } })
  await prisma.abrechnungslauf.create({ data: { nummer: 1, rechnungsdatum: ende, veranstaltungId } })
}
