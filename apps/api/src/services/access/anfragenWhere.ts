import type { Prisma } from '@prisma/client'

import { geltungsbereich, type Actor } from '../../util/zugriff.js'

/** System Admins sehen alle Anfragen, alle anderen nur die an Gliederungen, deren Einstellungen sie bearbeiten */
export function anfragenWhere(actor: Actor): Prisma.GliederungToAccountWhereInput {
  if (actor.account.role === 'ADMIN') return {}
  return { gliederungId: { in: geltungsbereich(actor, 'einstellungen.bearbeiten').gliederungIds } }
}
