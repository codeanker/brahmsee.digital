import { AccountStatus, GliederungAccountRole, PrismaClient, Role } from '@prisma/client'

import { hashPassword } from '@codeanker/authentication'

import { logger } from '../../src/logger.js'
import logActivity from '../../src/util/activity.js'

import { edv, testLogins } from './daten.js'
import type { Seeder } from './index.js'

type SeedAccount = {
  email: string
  password: string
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
    // Wartet noch auf die Freigabe für die Gliederung
    email: 'anfrage@example.org',
    password: 'gliederung',
    role: Role.GLIEDERUNG_ADMIN,
    firstname: 'Swantje',
    lastname: 'Claussen',
    gliederung: edv.nortorf,
    confirmed: false,
  },
]

const createAccount: Seeder = async (prisma: PrismaClient) => {
  for (const { email, password, role, firstname, lastname, gliederung: nummer, confirmed } of accounts) {
    if ((await prisma.account.findUnique({ where: { email } })) !== null) continue

    const gliederung = nummer ? { connect: { edv: nummer } } : undefined
    const { id } = await prisma.account.create({
      data: {
        email,
        password: await hashPassword(password),
        role,
        status: AccountStatus.AKTIV,
        activatedAt: new Date(),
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
                  createdAt: new Date(),
                  role: GliederungAccountRole.DELEGATIONSLEITER,
                  gliederung,
                  confirmedByGliederung: confirmed,
                  confirmedAt: confirmed ? new Date() : null,
                },
              }
            : undefined,
      },
      select: { id: true },
    })

    await logActivity({
      type: 'CREATE',
      description: 'account was created via db seeder',
      subjectType: 'account',
      subjectId: id,
    })
    logger.info('Created account.', { email, password, role })
  }
}

export default createAccount
