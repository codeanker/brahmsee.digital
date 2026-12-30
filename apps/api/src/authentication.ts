import { createHmac } from 'node:crypto'

import type { Account } from '@prisma/client'

import { createAuthentication } from '@codeanker/authentication'

import config from './config.js'

const { readToken, sign } = createAuthentication({
  jwtSecret: config.authentication.secret,
  expiresIn: config.authentication.expiresIn,
})

/** So lange bleibt jemand mit „Auf diesem Gerät angemeldet bleiben“ angemeldet */
const angemeldetBleiben = '90d'

export type TokenAccount = Pick<Account, 'id' | 'zugang'>

/** Das Token gilt nur für den Zugang, über den der Login lief. */
export function signAccount({ id, zugang }: TokenAccount, bleiben = false) {
  return bleiben ? sign({ sub: id, zugang }, angemeldetBleiben) : sign({ sub: id, zugang })
}

/**
 * Liest ID und Zugang aus dem Token. Mit beidem muss der Account gesucht werden: Wechselt jemand den Zugang,
 * gelten die alten Token nicht mehr.
 */
export function getAccountFromHeader(authorizationHeader: string | undefined): TokenAccount | undefined {
  const token = readToken(authorizationHeader)
  if (token === undefined) return undefined
  // Token von vor der Trennung stammen aus dem Login mit Passwort oder ISC
  return { id: token.sub, zugang: token.zugang === 'TEILNEHMEND' ? 'TEILNEHMEND' : 'VERWALTUNG' }
}

/** Der Hash hängt am Schlüssel des Servers. Aus der Datenbank allein lässt sich der Code nicht errechnen. */
export function hashLoginCode(accountId: string, code: string) {
  return createHmac('sha256', config.authentication.secret).update(`${accountId}:${code}`).digest('hex')
}
