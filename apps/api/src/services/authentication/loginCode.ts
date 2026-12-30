import { randomInt, timingSafeEqual } from 'node:crypto'

import { AccountStatus, type Prisma } from '@prisma/client'

import { hashLoginCode } from '../../authentication.js'
import config from '../../config.js'
import prisma from '../../prisma.js'
import { sendMail } from '../../util/mail.js'
import { kontoAusAnmeldung } from '../account/helpers/kontoAusAnmeldung.js'

const minute = 60 * 1000

export const loginCodeRegeln = {
  /** So lange gilt ein Code */
  gueltigMinuten: 10,
  /** Danach ist der Code verbraucht, auch wenn er noch gilt */
  maxVersuche: 5,
  /** So viele Codes verschicken wir je Konto und Stunde */
  maxProStunde: 5,
}

/** Ein deaktiviertes Konto bleibt gesperrt. Ein offenes wird mit dem ersten Code aktiv, er bestätigt die Adresse. */
const darfCodeNutzen = {
  zugang: 'TEILNEHMEND',
  status: { not: AccountStatus.DEAKTIVIERT },
} satisfies Prisma.AccountWhereInput

/** Findet das Konto zur Adresse. Die genaue Schreibweise geht vor, danach ist Groß- und Kleinschreibung egal. */
export async function findAccountByEmail(email: string) {
  const select = { id: true, email: true, zugang: true, status: true } satisfies Prisma.AccountSelect
  return (
    (await prisma.account.findUnique({ where: { email }, select })) ??
    (await prisma.account.findFirst({
      where: { email: { equals: email, mode: 'insensitive' } },
      orderBy: { id: 'asc' },
      select,
    }))
  )
}

const mailRahmen = { gliederung: 'DLRG-Jugend', hostname: 'brahmsee.digital', veranstaltung: 'brahmsee.digital' }

/**
 * Schickt einen Code, wenn zur Adresse Teilnehmende gehören. Was passiert ist, erfährt nur das Postfach:
 * Der Aufruf im Browser bekommt in jedem Fall dieselbe Antwort.
 */
export async function sendLoginCode(email: string) {
  const account = (await findAccountByEmail(email)) ?? (await kontoAusAnmeldung(email))
  if (account === null || account.status === AccountStatus.DEAKTIVIERT) return

  if (account.zugang === 'VERWALTUNG') {
    await sendMail({
      to: account.email,
      subject: 'Dein Login bei brahmsee.digital',
      categories: ['account', 'login'],
      template: 'account-login-verwaltung',
      variables: { ...mailRahmen, name: 'zusammen', loginUrl: `${config.clientUrl}/login/verwaltung` },
    })
    return
  }

  const code = randomInt(0, 1_000_000).toString().padStart(6, '0')
  const angelegt = await prisma.$transaction(async (tx) => {
    // Sperrt das Konto für die Dauer der Zählung, sonst zählen gleichzeitige Anfragen aneinander vorbei
    await tx.$queryRaw`SELECT "id" FROM "Account" WHERE "id" = ${account.id} FOR UPDATE`
    const zuletzt = await tx.loginCode.count({
      where: { accountId: account.id, createdAt: { gt: new Date(Date.now() - 60 * minute) } },
    })
    if (zuletzt >= loginCodeRegeln.maxProStunde) return false

    // Alte Codes braucht niemand mehr, es gilt immer nur der neueste
    await tx.loginCode.deleteMany({
      where: { accountId: account.id, createdAt: { lt: new Date(Date.now() - 24 * 60 * minute) } },
    })
    await tx.loginCode.create({
      data: {
        accountId: account.id,
        hash: hashLoginCode(account.id, code),
        expiresAt: new Date(Date.now() + loginCodeRegeln.gueltigMinuten * minute),
      },
    })
    return true
  })
  if (!angelegt) return

  await sendMail({
    to: account.email,
    subject: 'Dein Code für brahmsee.digital',
    categories: ['account', 'login'],
    template: 'account-login-code',
    vertraulich: true,
    variables: { ...mailRahmen, name: 'zusammen', code, minuten: loginCodeRegeln.gueltigMinuten },
  })
}

/** Löst den Code ein. Er gilt einmal, jeder Versuch zählt, auch bei gleichzeitigen Anfragen. */
export async function redeemLoginCode(email: string, code: string) {
  const gefunden = await findAccountByEmail(email)
  if (gefunden === null) return null
  const account = await prisma.account.findFirst({
    where: { id: gefunden.id, ...darfCodeNutzen },
    select: { id: true, zugang: true, loginCodes: { orderBy: { createdAt: 'desc' }, take: 1 } },
  })
  const loginCode = account?.loginCodes[0]
  if (!account || !loginCode) return null

  const offen = { id: loginCode.id, usedAt: null, expiresAt: { gt: new Date() } }
  const versuch = await prisma.loginCode.updateMany({
    where: { ...offen, versuche: { lt: loginCodeRegeln.maxVersuche } },
    data: { versuche: { increment: 1 } },
  })
  if (versuch.count === 0) return null

  if (!timingSafeEqual(Buffer.from(loginCode.hash), Buffer.from(hashLoginCode(account.id, code)))) return null

  const eingeloest = await prisma.loginCode.updateMany({ where: offen, data: { usedAt: new Date() } })
  return eingeloest.count === 1 ? account : null
}
