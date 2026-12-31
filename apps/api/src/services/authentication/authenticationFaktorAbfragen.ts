import { TRPCError } from '@trpc/server'
import { z } from 'zod'

import prisma from '../../prisma.js'
import { mergeRouters } from '../../trpc.js'
import { definePublicMutateProcedure } from '../../types/defineProcedure.js'

import { leseGeheimnis } from './authenticationFaktorEinrichten.js'
import { aufgabeZumAnmelden, pruefePasskey, zPasskey } from './passkey.js'
import { passenderSchritt } from './totp.js'
import { ausweisFuer, leseAusweis, loeseCodeEin, melde, merkeGeraet, notiereFaktor, zaehleVersuch } from './zweiterFaktor.js'

const ausweis = z.string().max(2000)

const passkeyAufgabe = definePublicMutateProcedure({
  key: 'faktorPasskeyAufgabe',
  inputSchema: z.strictObject({ ausweis }),
  handler: async ({ input }) => {
    const options = await aufgabeZumAnmelden((await leseAusweis(input.ausweis, ['abfragen'])).account)
    if (options === undefined) {
      throw new TRPCError({ code: 'BAD_REQUEST', message: 'Zu deinem Konto gibt es keinen Passkey.' })
    }
    return options
  },
})

/** Ein Code aus der App gilt einmal, auch wenn er noch angezeigt wird */
async function pruefeApp({ id, geheimnis }: { id: string; geheimnis: string }, code: string) {
  const schritt = passenderSchritt(geheimnis, code)
  if (schritt === undefined) return false
  const { count } = await prisma.zweiterFaktor.updateMany({
    where: { id, letzterSchritt: { lt: schritt } },
    data: { letzterSchritt: schritt },
  })
  return count === 1
}

const pruefen = definePublicMutateProcedure({
  key: 'faktorPruefen',
  inputSchema: z.strictObject({
    ausweis,
    nachweis: z.union([z.strictObject({ code: z.string().regex(/^\d{6}$/) }), z.strictObject({ passkey: zPasskey })]),
    geraetMerken: z.boolean(),
  }),
  handler: async ({ input: { ausweis, nachweis, geraetMerken } }) => {
    const { account } = await leseAusweis(ausweis, ['abfragen'])
    await zaehleVersuch(account.id)

    const app = account.faktoren.find(({ art }) => art === 'APP')
    const stimmt =
      'passkey' in nachweis
        ? await pruefePasskey(account, nachweis.passkey)
        : app?.geheimnis != null &&
          (await pruefeApp({ id: app.id, geheimnis: leseGeheimnis(account.id, app.geheimnis) }, nachweis.code))
    if (!stimmt) {
      throw new TRPCError({
        code: 'UNAUTHORIZED',
        message:
          'passkey' in nachweis
            ? 'Der Passkey hat nicht gepasst. Versuche es noch einmal.'
            : 'Der Code stimmt nicht oder wurde schon benutzt. Warte auf den nächsten in der App.',
      })
    }
    const geraet = geraetMerken ? await merkeGeraet(account.id) : undefined
    return { ...(await melde(account)), geraet }
  },
})

/** Mit einem Wiederherstellungscode geht es nur weiter zum Einrichten, nicht in die Anwendung */
const wiederherstellen = definePublicMutateProcedure({
  key: 'faktorWiederherstellen',
  inputSchema: z.strictObject({ ausweis, code: z.string().max(40) }),
  handler: async ({ input }) => {
    const { account } = await leseAusweis(input.ausweis, ['abfragen'])
    await zaehleVersuch(account.id)
    if (!(await loeseCodeEin(account.id, input.code))) {
      throw new TRPCError({ code: 'UNAUTHORIZED', message: 'Der Code stimmt nicht oder wurde schon benutzt.' })
    }
    await notiereFaktor('OTHER', 'Wiederherstellungscode benutzt', account.id)
    return { ausweis: ausweisFuer(account, 'ersetzen') }
  },
})

export const authenticationFaktorAbfragenRouter = mergeRouters(passkeyAufgabe, pruefen, wiederherstellen)
