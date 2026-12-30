import type { Prisma } from '@prisma/client'

/** Mit dem Zugriff auf eine Gliederung gilt der Login der Verwaltung. Admins behalten ihre Rolle. */
export async function giveVerwaltungszugang(tx: Prisma.TransactionClient, accountId: string) {
  await tx.account.updateMany({
    where: { id: accountId, role: { not: 'ADMIN' } },
    data: { role: 'GLIEDERUNG_ADMIN', zugang: 'VERWALTUNG' },
  })
}

/**
 * Zugang für ein Konto, das keine Gliederung verwaltet: Mit einer vergebenen Rolle bleibt es in der Verwaltung. Wer
 * nur über das ISC kam und nie jemanden angemeldet hat, nimmt nicht teil und kann erneut Zugriff anfragen. Alle anderen melden sich mit einem Code an.
 */
export async function zugangOhneRolle(tx: Prisma.TransactionClient, accountId: string) {
  const nurVerwaltung = await tx.account.count({
    where: {
      id: accountId,
      OR: [{ rollen: { some: {} } }, { dlrgOauthId: { not: null }, Anmeldung: { none: {} } }],
    },
  })
  return nurVerwaltung > 0 ? 'VERWALTUNG' : 'TEILNEHMEND'
}

/** Was bleibt, wenn jemand nicht mehr System Admin ist: die Zugriffe auf Gliederungen und die vergebenen Rollen */
export async function rolleOhneSystemAdmin(tx: Prisma.TransactionClient, accountId: string) {
  const gliederungen = await tx.gliederungToAccount.count({ where: { accountId, confirmedByGliederung: true } })
  if (gliederungen > 0) return { role: 'GLIEDERUNG_ADMIN', zugang: 'VERWALTUNG' } as const
  return { role: 'USER', zugang: await zugangOhneRolle(tx, accountId) } as const
}

/** Entzieht die Rolle, wenn kein bestätigter Zugriff auf eine Gliederung übrig ist. */
export async function removeVerwaltungszugang(tx: Prisma.TransactionClient, accountId: string) {
  await tx.account.updateMany({
    where: { id: accountId, role: 'GLIEDERUNG_ADMIN', GliederungToAccount: { none: { confirmedByGliederung: true } } },
    data: { role: 'USER', zugang: await zugangOhneRolle(tx, accountId) },
  })
}

/** Mit einer Rolle in einer Veranstaltung gilt der Login der Verwaltung. Die Rolle des Accounts bleibt, wie sie ist. */
export async function giveRollenzugang(tx: Prisma.TransactionClient, accountId: string) {
  await tx.account.updateMany({ where: { id: accountId }, data: { zugang: 'VERWALTUNG' } })
}

/** Bringt den Login in Ordnung, nachdem eine Rolle oder der Zugriff auf eine Gliederung weggefallen ist. */
export async function zugangNachEntzug(tx: Prisma.TransactionClient, accountId: string) {
  await removeVerwaltungszugang(tx, accountId)
  await tx.account.updateMany({
    where: { id: accountId, role: 'USER', rollen: { none: {} }, GliederungToAccount: { none: {} } },
    data: { zugang: await zugangOhneRolle(tx, accountId) },
  })
}
