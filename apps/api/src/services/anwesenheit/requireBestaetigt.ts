import { AnmeldungStatus } from '@prisma/client'
import { TRPCError } from '@trpc/server'

import prisma from '../../prisma.js'
import { managedAnmeldungWhere } from '../../util/accessScope.js'
import type { Actor } from '../../util/zugriff.js'

/**
 * Bricht ab, wenn eine der Anmeldungen nicht bestätigt ist oder der Account sie nicht verwaltet.
 */
export async function requireBestaetigt(actor: Actor, anmeldungIds: string[]): Promise<string[]> {
  const ids = Array.from(new Set(anmeldungIds))
  const count = await prisma.anmeldung.count({
    where: { AND: [managedAnmeldungWhere(actor, 'anwesenheit.bearbeiten'), { id: { in: ids }, status: AnmeldungStatus.BESTAETIGT }] },
  })
  if (count !== ids.length) {
    throw new TRPCError({ code: 'NOT_FOUND' })
  }
  return ids
}
