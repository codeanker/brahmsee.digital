import { randomUUID } from 'node:crypto'

import config from '../../config.js'
import prisma from '../../prisma.js'
import { sendMail } from '../../util/mail.js'
import { createPasswordUrl } from '../account/helpers/passwordToken.js'

const mailRahmen = { hostname: 'brahmsee.digital', veranstaltung: 'Zugriffsanfrage' }

/** Vermerkt die Anfrage und fragt bei der Gliederung nach. Ohne Domain entscheidet ein Admin in der Verwaltung. */
export async function requestAccess(accountId: string, gliederung: { id: string; name: string; domain: string | null }) {
  const token = randomUUID()
  await prisma.gliederungToAccount.create({
    data: {
      createdAt: new Date(),
      gliederungId: gliederung.id,
      accountId,
      role: 'DELEGATIONSLEITER',
      confirmedByGliederung: false,
      confirmByGliederungToken: token,
    },
  })

  if (!gliederung.domain) return
  await sendMail({
    to: `info@${gliederung.domain}`,
    subject: 'Zugriffsanfrage auf deine Gliederung',
    template: 'gliederung-access-request-info',
    categories: ['access', 'gliederung'],
    vertraulich: true,
    variables: {
      ...mailRahmen,
      gliederung: gliederung.name,
      name: gliederung.name,
      confirmLink: `${config.clientUrl}/confirm/gliederung-access/${token}`,
    },
  })
}

/**
 * Teilt die Entscheidung mit. Wer bisher teilgenommen hat, meldet sich ab jetzt in der Verwaltung an
 * und bekommt dafür den Link zum Setzen eines Passworts.
 */
export async function sendAccessDecision(accountId: string, gliederung: string, decision: boolean) {
  const account = await prisma.account.findUniqueOrThrow({
    where: { id: accountId },
    select: { email: true, password: true, dlrgOauthId: true, person: { select: { firstname: true, lastname: true } } },
  })
  const brauchtPasswort = decision && !account.password && account.dlrgOauthId === null

  await sendMail({
    to: account.email,
    categories: ['access', 'gliederung'],
    template: 'gliederung-access-request-decision',
    subject: `Zugriffsanfrage auf deine Gliederung ${decision ? 'bestätigt' : 'abgelehnt'}`,
    vertraulich: true,
    variables: {
      ...mailRahmen,
      gliederung,
      name: `${account.person.firstname} ${account.person.lastname}`,
      decision,
      loginUrl: `${config.clientUrl}/login/verwaltung`,
      passwortUrl: brauchtPasswort ? await createPasswordUrl(accountId, 7 * 24) : null,
    },
  })
}
