import { AccountStatus } from '@prisma/client'
import { TRPCError } from '@trpc/server'
import { z } from 'zod'

import { hashPassword, passwordMatches } from '@codeanker/authentication'

import prisma from '../../prisma.js'
import { definePublicMutateProcedure } from '../../types/defineProcedure.js'

import { ausweisFuer, istGemerkt, melde } from './zweiterFaktor.js'

/** Vergleichswert, wenn es kein Passwort gibt. So dauert die Antwort in jedem Fall gleich lang. */
const ersatzHash = hashPassword(crypto.randomUUID())

/**
 * Login der Verwaltung. Das Passwort allein öffnet nichts, danach folgt der zweite Faktor.
 * Teilnehmende melden sich mit einem Code an, siehe authenticationCodeEinloesen.
 */
export const authenticationLoginProcedure = definePublicMutateProcedure({
  key: 'login',
  inputSchema: z.strictObject({
    email: z.string(),
    password: z.string(),
    /** Kennung eines Geräts, auf dem der zweite Faktor schon bestätigt ist */
    geraet: z.string().max(100).optional(),
  }),
  async handler({ input }) {
    const account = await prisma.account.findUnique({
      where: { email: input.email },
      select: {
        id: true,
        password: true,
        status: true,
        zugang: true,
        sitzung: true,
        faktoren: { select: { art: true } },
      },
    })

    const stimmt = await passwordMatches(account?.password || (await ersatzHash), input.password)
    if (account === null || !stimmt) {
      throw new TRPCError({ code: 'UNAUTHORIZED', message: 'E-Mail oder Passwort stimmt nicht.' })
    }

    // Diese Hinweise bekommt nur, wer das Passwort kennt
    if (account.zugang !== 'VERWALTUNG') {
      throw new TRPCError({
        code: 'FORBIDDEN',
        message: 'Dieses Konto hat kein Passwort mehr. Melde dich mit einem Code an deine E-Mail-Adresse an.',
      })
    }
    if (account.status !== AccountStatus.AKTIV) {
      throw new TRPCError({
        code: 'FORBIDDEN',
        message:
          'Dein Konto ist nicht aktiv. Vielleicht musst du noch deine E-Mail-Adresse bestätigen, schau dafür in dein Postfach.',
      })
    }

    const wege = account.faktoren.map(({ art }) => art)
    if (wege.length === 0) return { schritt: 'einrichten', ausweis: ausweisFuer(account, 'einrichten') } as const
    if (await istGemerkt(account.id, input.geraet)) return { schritt: 'fertig', ...(await melde(account)) } as const
    return { schritt: 'abfragen', wege, ausweis: ausweisFuer(account, 'abfragen') } as const
  },
})
