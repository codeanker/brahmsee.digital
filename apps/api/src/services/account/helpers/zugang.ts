import type { Prisma } from '@prisma/client'

/** Mit dem Zugriff auf eine Gliederung gilt der Login der Verwaltung. Admins behalten ihre Rolle. */
export async function giveVerwaltungszugang(tx: Prisma.TransactionClient, accountId: string) {
  await tx.account.updateMany({
    where: { id: accountId, role: { not: 'ADMIN' } },
    data: { role: 'GLIEDERUNG_ADMIN', zugang: 'VERWALTUNG' },
  })
}

/**
 * Zugang für ein Konto ohne Rolle in der Verwaltung: Wer nur über das ISC kam und nie jemanden angemeldet hat,
 * nimmt nicht teil und kann erneut Zugriff anfragen. Alle anderen melden sich mit einem Code an.
 */
export async function zugangOhneRolle(tx: Prisma.TransactionClient, accountId: string) {
  const nurIsc = await tx.account.count({
    where: { id: accountId, dlrgOauthId: { not: null }, Anmeldung: { none: {} } },
  })
  return nurIsc > 0 ? 'VERWALTUNG' : 'TEILNEHMEND'
}

/** Entzieht die Rolle, wenn kein bestätigter Zugriff auf eine Gliederung übrig ist. */
export async function removeVerwaltungszugang(tx: Prisma.TransactionClient, accountId: string) {
  await tx.account.updateMany({
    where: { id: accountId, role: 'GLIEDERUNG_ADMIN', GliederungToAccount: { none: { confirmedByGliederung: true } } },
    data: { role: 'USER', zugang: await zugangOhneRolle(tx, accountId) },
  })
}
