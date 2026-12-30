import type { Prisma } from '@prisma/client'
import z from 'zod'

import { accessibleAnmeldungWhere } from '../../util/accessScope.js'
import type { Actor } from '../../util/zugriff.js'

export const scopeSchema = z.discriminatedUnion('type', [
  z.strictObject({
    type: z.literal('veranstaltung'),
    veranstaltungId: z.string().uuid(),
  }),
  z.strictObject({
    type: z.literal('unterveranstaltung'),
    unterveranstaltungId: z.string().uuid(),
  }),
  z.strictObject({
    type: z.literal('own'),
  }),
])

/**
 * Der gewünschte Ausschnitt, begrenzt auf das, was der Account sehen darf.
 */
export function getScope(actor: Actor, filter: z.infer<typeof scopeSchema>): Prisma.AnmeldungWhereInput {
  const access = accessibleAnmeldungWhere(actor, 'ansehen')

  if (filter.type === 'veranstaltung') {
    return { AND: [access, { unterveranstaltung: { veranstaltungId: filter.veranstaltungId } }] }
  } else if (filter.type === 'unterveranstaltung') {
    return { AND: [access, { unterveranstaltungId: filter.unterveranstaltungId }] }
  }

  return { accountId: actor.accountId }
}
