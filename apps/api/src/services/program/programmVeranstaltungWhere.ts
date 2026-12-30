import type { Prisma } from '@prisma/client'

import { geltungsbereich, type Actor } from '../../util/zugriff.js'

/** Veranstaltungen, deren Programm der Account ändern darf */
export function programmVeranstaltungWhere(actor: Actor): Prisma.VeranstaltungWhereInput {
  const { plattform, veranstaltungIds } = geltungsbereich(actor, 'programm.bearbeiten')
  return plattform ? {} : { id: { in: veranstaltungIds } }
}
