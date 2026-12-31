import { Role } from '@prisma/client'
import { TRPCError } from '@trpc/server'
import { z } from 'zod'

import { passwordMatches } from '@codeanker/authentication'

import prisma from '../../prisma.js'
import { mergeRouters } from '../../trpc.js'
import { defineProtectedMutateProcedure, defineProtectedQueryProcedure } from '../../types/defineProcedure.js'
import {
  ausweisFuer,
  entferneFaktoren,
  erneuereCodes,
  notiereFaktor,
  zaehleVersuch,
} from '../authentication/zweiterFaktor.js'

const verwaltung: Role[] = [Role.ADMIN, Role.GLIEDERUNG_ADMIN, Role.USER]

/** Der zweite Faktor des eigenen Accounts */
const eigener = defineProtectedQueryProcedure({
  key: 'faktorGet',
  roleIds: verwaltung,
  inputSchema: z.void(),
  handler: async ({ ctx }) => {
    const { password, faktoren, _count } = await prisma.account.findUniqueOrThrow({
      where: { id: ctx.accountId },
      select: {
        password: true,
        faktoren: { select: { art: true, createdAt: true }, orderBy: { createdAt: 'asc' } },
        _count: { select: { wiederherstellungscodes: { where: { usedAt: null } } } },
      },
    })
    return { mitPasswort: password !== null, faktoren, codes: _count.wiederherstellungscodes }
  },
})

/** Eine offene Sitzung reicht nicht, um den Schutz zu ändern. Falsche Passwörter zählen wie falsche Codes. */
async function pruefePasswort(accountId: string, passwort: string) {
  await zaehleVersuch(accountId)
  const account = await prisma.account.findFirst({
    where: { id: accountId, zugang: 'VERWALTUNG', faktoren: { some: {} } },
    select: { id: true, sitzung: true, password: true },
  })
  if (!account || !(await passwordMatches(account.password, passwort))) {
    throw new TRPCError({ code: 'BAD_REQUEST', message: 'Das Passwort stimmt nicht.' })
  }
  await prisma.account.update({
    where: { id: accountId },
    data: { faktorVersuche: 0, faktorVersucheAb: null },
    select: { id: true },
  })
  return account
}

const zPasswort = z.strictObject({ passwort: z.string() })

const neueCodes = defineProtectedMutateProcedure({
  key: 'faktorCodesErneuern',
  roleIds: verwaltung,
  inputSchema: zPasswort,
  handler: async ({ ctx, input }) => {
    const { id } = await pruefePasswort(ctx.accountId, input.passwort)
    const codes = await prisma.$transaction((tx) => erneuereCodes(tx, id))
    await notiereFaktor('UPDATE', 'Neue Wiederherstellungscodes erzeugt', id)
    return codes
  },
})

/** Beginnt das Einrichten eines weiteren Wegs, weiter geht es mit authentication.faktorAppVorbereiten und Passkey */
const ergaenzen = defineProtectedMutateProcedure({
  key: 'faktorErgaenzen',
  roleIds: verwaltung,
  inputSchema: zPasswort,
  handler: async ({ ctx, input }) => ({
    ausweis: ausweisFuer(await pruefePasswort(ctx.accountId, input.passwort), 'ergaenzen'),
  }),
})

const zuruecksetzen = defineProtectedMutateProcedure({
  key: 'faktorZuruecksetzen',
  roleIds: [Role.ADMIN],
  inputSchema: z.strictObject({ id: z.string().uuid() }),
  handler: async ({ ctx, input }) => {
    await prisma.$transaction((tx) => entferneFaktoren(tx, input.id))
    await notiereFaktor('DELETE', 'Zweiter Faktor zurückgesetzt', input.id, ctx.accountId)
  },
})

export const accountFaktorRouter = mergeRouters(eigener, neueCodes, ergaenzen, zuruecksetzen)
