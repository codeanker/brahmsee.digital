import { randomUUID } from 'node:crypto'

import z from 'zod'

import config from '../../config.js'
import { logger } from '../../logger.js'
import prisma from '../../prisma.js'
import { definePublicMutateProcedure } from '../../types/defineProcedure.js'
import { sendMail } from '../../util/mail.js'
import { requestAccess } from '../access/helpers.js'
import { findAccountByEmail } from '../authentication/loginCode.js'

import { createPasswordUrl } from './helpers/passwordToken.js'

const ZAccountGliederungCreate = z.strictObject({
  firstname: z.string().trim().min(1),
  lastname: z.string().trim().min(1),
  email: z.string().trim().email(),
  gliederungId: z.string().uuid(),
})

async function register(data: z.infer<typeof ZAccountGliederungCreate>) {
  const { email, firstname, lastname } = data
  const mailRahmen = { hostname: 'brahmsee.digital', veranstaltung: 'brahmsee.digital', name: `${firstname} ${lastname}` }
  const gliederung = await prisma.gliederung.findUniqueOrThrow({ where: { id: data.gliederungId } })

  const vorhanden = await findAccountByEmail(email)
  if (vorhanden !== null) {
    // Nur das Postfach erfährt, dass es das Konto schon gibt
    const teilnehmend = vorhanden.zugang === 'TEILNEHMEND'
    await sendMail({
      to: vorhanden.email,
      subject: 'Du hast schon ein Konto',
      categories: ['account', 'create'],
      template: 'account-vorhanden',
      variables: {
        ...mailRahmen,
        name: 'zusammen',
        gliederung: gliederung.name,
        teilnehmend,
        loginUrl: `${config.clientUrl}/login${teilnehmend ? '' : '/verwaltung'}`,
      },
    })
    return
  }

  const account = await prisma.account.create({
    data: {
      email,
      role: 'USER',
      zugang: 'VERWALTUNG',
      activationToken: randomUUID(),
      person: {
        create: { firstname, lastname, email, telefon: '', gliederung: { connect: { id: gliederung.id } } },
      },
    },
    select: { id: true },
  })
  await requestAccess(account.id, gliederung)
  await sendMail({
    to: email,
    subject: 'Lege dein Passwort fest',
    categories: ['account', 'create'],
    template: 'account-passwort-festlegen',
    vertraulich: true,
    variables: { ...mailRahmen, gliederung: gliederung.name, passwortUrl: await createPasswordUrl(account.id, 7 * 24) },
  })
}

/** Konto für alle, die in einer Gliederung mitorganisieren. Bis zur Bestätigung sieht es nur die eigene Anfrage. */
export const accountGliederungCreateProcedure = definePublicMutateProcedure({
  key: 'gliederungCreate',
  inputSchema: ZAccountGliederungCreate,
  handler: ({ input }) => {
    // Nicht abwarten: Sonst verrät die Dauer der Antwort, ob es die Adresse gibt
    register(input).catch((error) => logger.error('Die Registrierung für eine Gliederung ist gescheitert', error))
  },
})
