import { randomUUID } from 'node:crypto'

import config from '../../../config.js'
import prisma from '../../../prisma.js'

const stunde = 60 * 60 * 1000

/** Der Link zum Setzen des Passworts. Ein neuer Link macht den vorigen ungültig. */
export async function createPasswordUrl(accountId: string, gueltigStunden: number) {
  const token = randomUUID()
  await prisma.account.update({
    where: { id: accountId },
    data: { passwordResetToken: token, passwordResetExpiresAt: new Date(Date.now() + gueltigStunden * stunde) },
  })
  return `${config.clientUrl}/password-reset/${token}`
}

/** Ein Link gilt bis zum Ablauf und nur für den Login der Verwaltung. */
export function validPasswordToken(token: string) {
  return {
    passwordResetToken: token,
    passwordResetExpiresAt: { gt: new Date() },
    zugang: 'VERWALTUNG' as const,
    status: { not: 'DEAKTIVIERT' as const },
  }
}
