import type { Prisma } from '@prisma/client'

import config from '../../config.js'
import prisma from '../../prisma.js'
import logActivity from '../../util/activity.js'
import { sendMail } from '../../util/mail.js'
import { createPasswordUrl } from '../account/helpers/passwordToken.js'
import { giveRollenzugang, giveVerwaltungszugang } from '../account/helpers/zugang.js'
import type { VergabeZiel } from './darfVergeben.js'

export type Zeitraum = { von: Date | null; bis: Date | null }

const datum = new Intl.DateTimeFormat('de-DE', { dateStyle: 'medium', timeZone: 'UTC' })

function zeitraumText({ von, bis }: Zeitraum) {
  if (von !== null && bis !== null) return `vom ${datum.format(von)} bis ${datum.format(bis)}`
  if (von !== null) return `ab ${datum.format(von)}`
  return bis === null ? null : `bis ${datum.format(bis)}`
}

/** Vergibt eine Rolle oder ändert den Zeitraum, wenn die Person sie dort schon hat */
export async function vergib(
  tx: Prisma.TransactionClient,
  { accountId, rolleId, ziel, zeitraum, vonAccountId }: {
    accountId: string
    rolleId: string
    ziel: VergabeZiel
    zeitraum: Zeitraum
    vonAccountId: string
  }
) {
  if ('gliederungId' in ziel) {
    const { gliederungId } = ziel
    const bestaetigt = {
      rolleId,
      ...zeitraum,
      role: 'DELEGATIONSLEITER',
      confirmedAt: new Date(),
      confirmedByGliederung: true,
      confirmByGliederungToken: null,
    } as const
    await tx.gliederungToAccount.upsert({
      where: { gliederungId_accountId: { gliederungId, accountId } },
      create: { gliederungId, accountId, createdAt: new Date(), ...bestaetigt },
      update: bestaetigt,
    })
    await giveVerwaltungszugang(tx, accountId)
    return
  }

  const { veranstaltungId } = ziel
  const vorhanden = await tx.rollenvergabe.findFirst({ where: { accountId, rolleId, veranstaltungId }, select: { id: true } })
  if (vorhanden === null) {
    await tx.rollenvergabe.create({
      data: { accountId, rolleId, veranstaltungId, ...zeitraum, vergebenVonId: vonAccountId },
    })
  } else {
    await tx.rollenvergabe.update({ where: { id: vorhanden.id }, data: zeitraum })
  }
  await giveRollenzugang(tx, accountId)
}

export async function benachrichtige(accountId: string, rolle: string, giltFuer: string, zeitraum: Zeitraum) {
  const { email, person, password, dlrgOauthId } = await prisma.account.findUniqueOrThrow({
    where: { id: accountId },
    select: { email: true, password: true, dlrgOauthId: true, person: { select: { firstname: true, lastname: true } } },
  })
  await sendMail({
    to: email,
    subject: `Deine Rolle ${rolle}`,
    categories: ['account', 'rolle'],
    template: 'rolle-vergeben',
    vertraulich: true,
    variables: {
      name: `${person.firstname} ${person.lastname}`,
      hostname: 'brahmsee.digital',
      veranstaltung: 'brahmsee.digital',
      gliederung: 'DLRG-Jugend',
      rolle,
      giltFuer,
      zeitraum: zeitraumText(zeitraum),
      loginUrl: `${config.clientUrl}/login/verwaltung`,
      passwortUrl: !password && dlrgOauthId === null ? await createPasswordUrl(accountId, 7 * 24) : null,
    },
  })
}

export const notiere = (type: 'CREATE' | 'UPDATE' | 'DELETE', description: string, accountId: string, causerId: string) =>
  logActivity({ type, description, subjectType: 'account', subjectId: accountId, causerId })
