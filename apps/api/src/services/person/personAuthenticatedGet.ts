import { Prisma, Role } from '@prisma/client'
import z from 'zod'

import prisma from '../../prisma.js'
import { defineProtectedQueryProcedure } from '../../types/defineProcedure.js'
import { geltungsbereich, leseZugriffe, zugriffSelect } from '../../util/zugriff.js'

const select = {
  ...zugriffSelect,
  id: true,
  email: true,
  status: true,
  benachrichtigungen: true,
  person: {
    select: {
      id: true,
      firstname: true,
      lastname: true,
      gliederungId: true,
      photoId: true,
    },
  },
  // Gliederungen, die der Account verwaltet
  GliederungToAccount: {
    ...zugriffSelect.GliederungToAccount,
    select: { ...zugriffSelect.GliederungToAccount.select, gliederung: { select: { id: true, name: true } } },
  },
  rollen: {
    ...zugriffSelect.rollen,
    select: { ...zugriffSelect.rollen.select, rolle: { select: { name: true, rechte: true } } },
  },
} satisfies Prisma.AccountSelect

/** Der angemeldete Account mit allem, was die Oberfläche für Menü und Schaltflächen braucht */
export async function ladeEigenenAccount(accountId: string) {
  const account = await prisma.account.findUniqueOrThrow({ where: { id: accountId }, select })
  const { rollen, GliederungToAccount, ...eigener } = account
  const zugriffe = leseZugriffe(account)
  const gliederungIds = geltungsbereich({ accountId, account, zugriffe }, '*').gliederungIds
  return {
    ...eigener,
    zugriffe,
    /** Gliederungen, auf die der Account heute Zugriff hat */
    gliederungen: GliederungToAccount.map(({ gliederung }) => gliederung).filter(({ id }) => gliederungIds.includes(id)),
    /** Name der ersten vergebenen Rolle, sie steht unter dem eigenen Namen im Menü */
    rollenname: rollen[0]?.rolle.name ?? null,
    /** Hat sich für die Verwaltung registriert und noch keine Rolle */
    wartetAufZugriff:
      account.role !== 'ADMIN' && account.zugang === 'VERWALTUNG' && rollen.length + GliederungToAccount.length === 0,
  }
}

export const personAuthenticatedGetProcedure = defineProtectedQueryProcedure({
  key: 'authenticatedGet',
  roleIds: [Role.ADMIN, Role.GLIEDERUNG_ADMIN, Role.USER],
  ohneZugriff: true,
  inputSchema: z.void(),
  handler: ({ ctx }) => ladeEigenenAccount(ctx.accountId),
})
