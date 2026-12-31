import { TRPCError } from '@trpc/server'
import { z } from 'zod'

import { definePublicMutateProcedure } from '../../types/defineProcedure.js'
import { entschluesseln, verschluesseln } from '../../util/verschluesselung.js'
import { mergeRouters } from '../../trpc.js'

import { aufgabeZumAnlegen, pruefeNeuenPasskey, zNeuerPasskey } from './passkey.js'
import { neuesGeheimnis, passenderSchritt, totpAdresse } from './totp.js'
import { ausweisFuer, einrichtungsschritte, leseAusweis, speichereFaktor } from './zweiterFaktor.js'

const ausweis = z.string().max(2000)

/** Liefert ein neues Geheimnis für die App. Gespeichert wird es erst, wenn ein Code daraus stimmt. */
const appVorbereiten = definePublicMutateProcedure({
  key: 'faktorAppVorbereiten',
  inputSchema: z.strictObject({ ausweis }),
  handler: async ({ input }) => {
    const { ausweis, account } = await leseAusweis(input.ausweis, einrichtungsschritte)
    const geheimnis = neuesGeheimnis()
    return {
      ausweis: ausweisFuer(account, ausweis.schritt, geheimnis),
      geheimnis,
      adresse: totpAdresse(geheimnis, account.email),
    }
  },
})

const appEinrichten = definePublicMutateProcedure({
  key: 'faktorAppEinrichten',
  inputSchema: z.strictObject({ ausweis, code: z.string().regex(/^\d{6}$/) }),
  handler: async ({ input }) => {
    const { ausweis } = await leseAusweis(input.ausweis, einrichtungsschritte)
    const { geheimnis } = ausweis
    const schritt = geheimnis && passenderSchritt(geheimnis, input.code)
    if (!geheimnis || !schritt) {
      throw new TRPCError({ code: 'BAD_REQUEST', message: 'Der Code stimmt nicht. Nimm den, den die App gerade zeigt.' })
    }
    return speichereFaktor(ausweis, {
      art: 'APP',
      geheimnis: verschluesseln(`totp:${ausweis.accountId}`, geheimnis),
      letzterSchritt: schritt,
    })
  },
})

const passkeyVorbereiten = definePublicMutateProcedure({
  key: 'faktorPasskeyVorbereiten',
  inputSchema: z.strictObject({ ausweis }),
  handler: async ({ input }) => aufgabeZumAnlegen((await leseAusweis(input.ausweis, einrichtungsschritte)).account),
})

const passkeyEinrichten = definePublicMutateProcedure({
  key: 'faktorPasskeyEinrichten',
  inputSchema: z.strictObject({ ausweis, antwort: zNeuerPasskey }),
  handler: async ({ input }) => {
    const { ausweis, account } = await leseAusweis(input.ausweis, einrichtungsschritte)
    const passkey = await pruefeNeuenPasskey(account.id, input.antwort)
    if (passkey === undefined) {
      throw new TRPCError({ code: 'BAD_REQUEST', message: 'Der Passkey ließ sich nicht anlegen. Versuche es noch einmal.' })
    }
    return speichereFaktor(ausweis, passkey)
  },
})

/** Liest das Geheimnis der App, siehe faktorAppEinrichten */
export const leseGeheimnis = (accountId: string, geheimnis: string) => entschluesseln(`totp:${accountId}`, geheimnis)

export const authenticationFaktorEinrichtenRouter = mergeRouters(
  appVorbereiten,
  appEinrichten,
  passkeyVorbereiten,
  passkeyEinrichten
)
