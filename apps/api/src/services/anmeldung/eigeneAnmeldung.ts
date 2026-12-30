import { TRPCError } from '@trpc/server'

import { dayjs } from '@codeanker/helpers'

import prisma from '../../prisma.js'
import type { Actor } from '../../util/accessScope.js'

/**
 * Bricht ab, wenn die Anmeldung nicht über das eigene Konto läuft oder nichts mehr daran zu ändern ist: nach einer
 * Absage und sobald die Veranstaltung begonnen hat.
 */
export async function requireEigeneLaufende({ accountId }: Actor, anmeldungId: string) {
  const anmeldung = await prisma.anmeldung.findFirst({
    where: { id: anmeldungId, accountId },
    select: { status: true, unterveranstaltung: { select: { veranstaltung: { select: { beginn: true } } } } },
  })
  if (anmeldung === null) {
    throw new TRPCError({ code: 'NOT_FOUND' })
  }
  if (!['OFFEN', 'BESTAETIGT'].includes(anmeldung.status)) {
    throw new TRPCError({ code: 'BAD_REQUEST', message: 'Diese Anmeldung ist nicht mehr aktiv.' })
  }
  if (!dayjs().isBefore(anmeldung.unterveranstaltung.veranstaltung.beginn, 'day')) {
    throw new TRPCError({
      code: 'BAD_REQUEST',
      message: 'Die Veranstaltung hat schon begonnen. Wende dich bitte an deine Gliederung.',
    })
  }
}
