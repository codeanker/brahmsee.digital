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

export type TokenAccount = Pick<Account, 'id' | 'zugang' | 'sitzung'>

/** Das Token gilt nur für den Zugang, über den der Login lief. */
export function signAccount({ id, zugang, sitzung }: TokenAccount, bleiben = false) {
  const inhalt = { sub: id, zugang, sitzung }
  return bleiben ? sign(inhalt, angemeldetBleiben) : sign(inhalt)
}

/**
 * Liest ID, Zugang und Sitzung aus dem Token. Mit allen dreien muss der Account gesucht werden: Wechselt jemand den
 * Zugang oder enden die Sitzungen, gelten die alten Token nicht mehr.
 */
export function getAccountFromHeader(authorizationHeader: string | undefined): TokenAccount | undefined {
  const token = readToken(authorizationHeader)
  if (token === undefined) return undefined
  // Token von vor der Trennung stammen aus dem Login mit Passwort oder ISC
  const zugang = token.zugang === 'TEILNEHMEND' ? 'TEILNEHMEND' : 'VERWALTUNG'
  return { id: token.sub, zugang, sitzung: token.sitzung ?? 0 }
}

/** Der Hash hängt am Schlüssel des Servers. Aus der Datenbank allein lässt sich der Code nicht errechnen. */
export function hashLoginCode(accountId: string, code: string) {
  return createHmac('sha256', config.authentication.secret).update(`${accountId}:${code}`).digest('hex')
}
