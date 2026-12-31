import { createHmac, randomBytes, randomInt } from 'node:crypto'

import { AccountStatus, type FaktorArt, type Prisma } from '@prisma/client'
import { TRPCError } from '@trpc/server'
import { z } from 'zod'

import { signAccount } from '../../authentication.js'
import config from '../../config.js'
import prisma from '../../prisma.js'
import logActivity from '../../util/activity.js'
import { entschluesseln, verschluesseln } from '../../util/verschluesselung.js'
import { ladeEigenenAccount } from '../person/personAuthenticatedGet.js'

const minute = 60 * 1000

export const faktorRegeln = {
  /** So lange hat jemand nach dem Passwort Zeit */
  ausweisMinuten: 15,
  maxVersuche: 5,
  /** Nach so vielen Minuten zählen die Versuche von vorn */
  sperreMinuten: 15,
  codes: 8,
  geraetTage: 30,
}

/**
 * Weist nach, dass das Passwort gestimmt hat. Der Ausweis öffnet keine Daten, er führt nur zum nächsten Schritt.
 * - `abfragen`: Der zweite Faktor fehlt noch.
 * - `einrichten`: Es gibt noch keinen.
 * - `ersetzen`: Nach einem Wiederherstellungscode, der alte Faktor fällt weg.
 * - `ergaenzen`: Ein weiterer Weg für jemanden, der schon angemeldet ist.
 */
const ZAusweis = z.strictObject({
  accountId: z.string(),
  sitzung: z.number(),
  schritt: z.enum(['abfragen', 'einrichten', 'ersetzen', 'ergaenzen']),
  /** Geheimnis der App, bis der erste Code daraus stimmt */
  geheimnis: z.string().optional(),
  bis: z.number(),
})
export type Ausweis = z.infer<typeof ZAusweis>

export const einrichtungsschritte = ['einrichten', 'ersetzen', 'ergaenzen'] as const satisfies Ausweis['schritt'][]

export function ausweisFuer(account: { id: string; sitzung: number }, schritt: Ausweis['schritt'], geheimnis?: string) {
  const bis = Date.now() + faktorRegeln.ausweisMinuten * minute
  const daten: Ausweis = { accountId: account.id, sitzung: account.sitzung, schritt, geheimnis, bis }
  return verschluesseln('ausweis', JSON.stringify(daten))
}

const abgelaufen = () =>
  new TRPCError({ code: 'UNAUTHORIZED', message: 'Das hat zu lange gedauert. Melde dich noch einmal mit deinem Passwort an.' })

/** Liest den Ausweis und lädt den Account dazu. Ein Zurücksetzen macht offene Ausweise ungültig. */
export async function leseAusweis(wert: string, schritte: readonly Ausweis['schritt'][]) {
  let ausweis: Ausweis
  try {
    ausweis = ZAusweis.parse(JSON.parse(entschluesseln('ausweis', wert)))
  } catch {
    throw abgelaufen()
  }
  if (ausweis.bis < Date.now() || !schritte.includes(ausweis.schritt)) throw abgelaufen()

  const account = await prisma.account.findFirst({
    where: {
      id: ausweis.accountId,
      sitzung: ausweis.sitzung,
      zugang: 'VERWALTUNG',
      status: AccountStatus.AKTIV,
      // Wer schon einen Faktor hat, richtet ohne ihn keinen neuen ein
      ...(ausweis.schritt === 'einrichten' ? { faktoren: { none: {} } } : {}),
    },
    select: { id: true, email: true, sitzung: true, zugang: true, faktoren: true },
  })
  if (account === null) throw abgelaufen()
  return { ausweis, account }
}

/** Zählt einen Versuch, auch bei gleichzeitigen Anfragen. Nach zu vielen ist für eine Weile Schluss. */
export async function zaehleVersuch(accountId: string) {
  const ab = new Date(Date.now() - faktorRegeln.sperreMinuten * minute)
  const neu = await prisma.account.updateMany({
    where: { id: accountId, OR: [{ faktorVersucheAb: null }, { faktorVersucheAb: { lt: ab } }] },
    data: { faktorVersuche: 1, faktorVersucheAb: new Date() },
  })
  if (neu.count === 1) return
  const weiterer = await prisma.account.updateMany({
    where: { id: accountId, faktorVersuche: { lt: faktorRegeln.maxVersuche } },
    data: { faktorVersuche: { increment: 1 } },
  })
  if (weiterer.count === 0) {
    throw new TRPCError({
      code: 'TOO_MANY_REQUESTS',
      message: `Zu viele Versuche. Warte ${faktorRegeln.sperreMinuten} Minuten und versuche es dann noch einmal.`,
    })
  }
}

const hash = (zweck: string, accountId: string, wert: string) =>
  createHmac('sha256', config.authentication.faktorSecret || config.authentication.secret)
    .update(`${zweck}:${accountId}:${wert}`)
    .digest('hex')

/** Ohne 0, 1, I und O, die sich beim Abschreiben leicht verwechseln lassen */
const zeichen = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'
const neuerCode = () => Array.from({ length: 8 }, () => zeichen[randomInt(zeichen.length)]).join('')

/** Ersetzt alle Wiederherstellungscodes. Im Klartext gibt es sie nur in dieser Antwort. */
export async function erneuereCodes(tx: Prisma.TransactionClient, accountId: string) {
  const codes = Array.from({ length: faktorRegeln.codes }, neuerCode)
  await tx.wiederherstellungscode.deleteMany({ where: { accountId } })
  await tx.wiederherstellungscode.createMany({
    data: codes.map((code) => ({ accountId, hash: hash('code', accountId, code) })),
  })
  return codes.map((code) => `${code.slice(0, 4)}-${code.slice(4)}`)
}

/** Löst einen Wiederherstellungscode ein. Jeder gilt einmal, Schreibweise und Bindestrich sind egal. */
export async function loeseCodeEin(accountId: string, eingabe: string) {
  const code = eingabe.toUpperCase().replace(/[^A-Z0-9]/g, '')
  const { count } = await prisma.wiederherstellungscode.updateMany({
    where: { accountId, hash: hash('code', accountId, code), usedAt: null },
    data: { usedAt: new Date() },
  })
  return count === 1
}

/** Merkt sich das Gerät. In der Datenbank steht nur der Hash. */
export async function merkeGeraet(accountId: string) {
  const geraet = randomBytes(32).toString('base64url')
  await prisma.$transaction([
    prisma.gemerktesGeraet.deleteMany({ where: { accountId, expiresAt: { lt: new Date() } } }),
    prisma.gemerktesGeraet.create({
      data: {
        accountId,
        hash: hash('geraet', accountId, geraet),
        expiresAt: new Date(Date.now() + faktorRegeln.geraetTage * 24 * 60 * minute),
      },
    }),
  ])
  return geraet
}

export async function istGemerkt(accountId: string, geraet: string | undefined) {
  if (!geraet) return false
  const anzahl = await prisma.gemerktesGeraet.count({
    where: { accountId, hash: hash('geraet', accountId, geraet), expiresAt: { gt: new Date() } },
  })
  return anzahl > 0
}

/** Beendet alle Sitzungen und vergisst alle Geräte. Danach fehlt der zweite Faktor, bis er neu eingerichtet ist. */
export async function entferneFaktoren(tx: Prisma.TransactionClient, accountId: string) {
  await tx.zweiterFaktor.deleteMany({ where: { accountId } })
  await tx.wiederherstellungscode.deleteMany({ where: { accountId } })
  await tx.gemerktesGeraet.deleteMany({ where: { accountId } })
  return tx.account.update({
    where: { id: accountId },
    data: { sitzung: { increment: 1 }, faktorVersuche: 0, faktorVersucheAb: null, passkeyAufgabe: null },
    select: { id: true, sitzung: true, zugang: true },
  })
}

export const faktorName: Record<FaktorArt, string> = { APP: 'App mit Code', PASSKEY: 'Passkey' }

type NeuerFaktor = Omit<Prisma.ZweiterFaktorUncheckedCreateInput, 'accountId'>

/** Speichert den Faktor. Beim ersten entstehen die Codes, ein weiterer Weg lässt sie unverändert. */
export async function speichereFaktor(ausweis: Ausweis, faktor: NeuerFaktor) {
  const { accountId } = ausweis
  const { account, codes } = await prisma.$transaction(async (tx) => {
    // Sperrt das Konto: Zwei Fenster dürfen nicht nebeneinander einrichten
    await tx.$queryRaw`SELECT "id" FROM "Account" WHERE "id" = ${accountId} FOR UPDATE`
    const stand = await tx.account.findFirst({
      where: { id: accountId, sitzung: ausweis.sitzung },
      select: { id: true, sitzung: true, zugang: true, _count: { select: { faktoren: true } } },
    })
    if (stand === null || (ausweis.schritt === 'einrichten' && stand._count.faktoren > 0)) throw abgelaufen()

    const account = ausweis.schritt === 'ersetzen' ? await entferneFaktoren(tx, accountId) : stand
    await tx.zweiterFaktor.deleteMany({ where: { accountId, art: faktor.art } })
    await tx.zweiterFaktor.create({ data: { ...faktor, accountId } })
    return { account, codes: ausweis.schritt === 'ergaenzen' ? [] : await erneuereCodes(tx, accountId) }
  })
  await notiereFaktor('CREATE', `Zweiter Faktor eingerichtet: ${faktorName[faktor.art]}`, accountId)
  return { codes, ...(await melde(account)) }
}

/** Schließt den Login ab */
export async function melde(account: Parameters<typeof signAccount>[0]) {
  await prisma.account.update({
    where: { id: account.id },
    data: { lastLoginAt: new Date(), faktorVersuche: 0, faktorVersucheAb: null },
    select: { id: true },
  })
  return { accessToken: signAccount(account), account: await ladeEigenenAccount(account.id) }
}

export const notiereFaktor = (
  type: 'CREATE' | 'UPDATE' | 'DELETE' | 'OTHER',
  description: string,
  accountId: string,
  causerId = accountId
) => logActivity({ type, description, subjectType: 'account', subjectId: accountId, causerId })
