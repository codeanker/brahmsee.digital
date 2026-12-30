import z from 'zod'

import config from '../../config.js'
import { logger } from '../../logger.js'
import prisma from '../../prisma.js'
import { definePublicMutateProcedure } from '../../types/defineProcedure.js'
import { sendMail } from '../../util/mail.js'

import { createPasswordUrl } from './helpers/passwordToken.js'

async function sendPasswordMail(email: string) {
  const account = await prisma.account.findUnique({
    where: { email },
    select: {
      id: true,
      email: true,
      dlrgOauthId: true,
      zugang: true,
      status: true,
      person: { select: { firstname: true, lastname: true } },
    },
  })
  if (account === null || account.status === 'DEAKTIVIERT') return

  const mail = { to: account.email, subject: 'Passwort zurücksetzen', categories: ['account', 'passwordReset'] }
  const variables = {
    gliederung: 'DLRG',
    name: `${account.person.firstname} ${account.person.lastname}`,
    hostname: 'brahmsee.digital',
    veranstaltung: 'brahmsee.digital',
  }

  if (account.zugang === 'TEILNEHMEND') {
    await sendMail({
      ...mail,
      template: 'account-login-ohne-passwort',
      variables: { ...variables, loginUrl: `${config.clientUrl}/login` },
    })
  } else if (account.dlrgOauthId !== null) {
    await sendMail({ ...mail, template: 'account-password-reset-oauth', variables })
  } else {
    await sendMail({
      ...mail,
      template: 'account-password-reset',
      vertraulich: true,
      variables: { ...variables, resetUrl: await createPasswordUrl(account.id, 2) },
    })
  }
}

export const accountPasswordResetRequestProcedure = definePublicMutateProcedure({
  key: 'requestPasswordReset',
  inputSchema: z.strictObject({
    email: z.string(),
  }),
  handler: ({ input }) => {
    // Nicht abwarten: Sonst verrät die Dauer der Antwort, ob es die Adresse gibt
    sendPasswordMail(input.email).catch((error) => logger.error('Die E-Mail zum Passwort wurde nicht verschickt', error))
  },
})
