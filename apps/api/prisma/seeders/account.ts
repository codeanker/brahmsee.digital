import { AccountStatus, GliederungAccountRole, PrismaClient, Role } from '@prisma/client'

import { dayjs } from '@codeanker/helpers'
import { hashPassword } from '@codeanker/authentication'

import { logger } from '../../src/logger.js'
import logActivity from '../../src/util/activity.js'

import { edv, testLogins } from './daten.js'
import type { Seeder } from './index.js'

type SeedAccount = {
  email: string
  /** Nur für den Login der Verwaltung, Teilnehmende bekommen einen Code */
  password?: string
  role: Role
  firstname: string
  lastname: string
  /** EDV-Nummer */
  gliederung?: string
  /** Verwaltet die Gliederung (true) oder wartet auf die Freigabe (false) */
  confirmed?: boolean
}

const accounts: SeedAccount[] = [
  { ...testLogins.admin, role: Role.ADMIN, firstname: 'Gabi', lastname: 'Musterfrau' },
  {
    ...testLogins.gliederung,
    role: Role.GLIEDERUNG_ADMIN,
    firstname: 'Wiebke',
    lastname: 'Struve',
    gliederung: edv.eckernfoerde,
    confirmed: true,
  },
  { ...testLogins.teilnehmer, role: Role.USER, firstname: 'Jana', lastname: 'Petersen', gliederung: edv.eckernfoerde },
  {
    email: 'hinnerk.paulsen@example.org',
    password: 'gliederung',
    role: Role.GLIEDERUNG_ADMIN,
    firstname: 'Hinnerk',
    lastname: 'Paulsen',
    gliederung: edv.eckernfoerde,
    confirmed: true,
  },
  {
    // Wartet noch auf die Freigabe für die Gliederung und sieht nur die eigene Anfrage
    email: 'anfrage@example.org',
    password: 'gliederung',
    role: Role.USER,
    firstname: 'Swantje',
    lastname: 'Claussen',
    gliederung: edv.nortorf,
    confirmed: false,
  },
]

/** Die Accounts gibt es schon seit dem Vorjahr */
const seit = dayjs().subtract(1, 'year').toDate()

const createAccount: Seeder = async (prisma: PrismaClient) => {
  for (const { email, password, role, firstname, lastname, gliederung: nummer, confirmed } of accounts) {
    if ((await prisma.account.findUnique({ where: { email } })) !== null) continue

    const gliederung = nummer ? { connect: { edv: nummer } } : undefined
    const { id } = await prisma.account.create({
      data: {
        email,
        password: password ? await hashPassword(password) : null,
        role,
        zugang: password ? 'VERWALTUNG' : 'TEILNEHMEND',
        status: AccountStatus.AKTIV,
        activatedAt: seit,
        person: {
          create: {
            firstname,
            lastname,
            email,
            telefon: '0151 00000000',
            birthday: new Date('1988-04-12'),
            gliederung,
          },
        },
        GliederungToAccount:
          gliederung && confirmed !== undefined
            ? {
                create: {
                  createdAt: seit,
                  role: GliederungAccountRole.DELEGATIONSLEITER,
                  gliederung,
                  confirmedByGliederung: confirmed,
                  confirmedAt: confirmed ? seit : null,
                },
              }
            : undefined,
      },
      select: { id: true },
    })

    await logActivity({
      type: 'CREATE',
      description: 'Account angelegt',
      subjectType: 'account',
      subjectId: id,
    })
    logger.info('Created account.', { email, password, role })
  }

  // Damit in der Verwaltung auch „Zuletzt angemeldet“ etwas zeigt
  await prisma.account.updateMany({
    where: { email: { in: accounts.map(({ email }) => email) }, lastLoginAt: null, status: AccountStatus.AKTIV },
    data: { lastLoginAt: dayjs().subtract(1, 'day').hour(18).minute(24).toDate() },
  })
}

export default createAccount
