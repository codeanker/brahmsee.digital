import { TRPCError } from '@trpc/server'
import z from 'zod'

import prisma from '../../prisma.js'
import type { Recht } from '../../rechte.js'
import { requireManagedUnterveranstaltung } from '../../util/accessScope.js'
import { hatRechtFuer, requireVeranstaltung, type Actor } from '../../util/zugriff.js'

/** Mit einer Veranstaltung schreibt der Landesverband, mit einer Ausschreibung deren Gliederung */
export const bereichSchema = z.union([
  z.strictObject({ veranstaltungId: z.string().uuid() }),
  z.strictObject({ unterveranstaltungId: z.string().uuid() }),
])

type Wo = { veranstaltungId: string; gliederungId: string | null }

/** Für E-Mails des Landesverbands genügt eine Rolle in der Gliederung nicht */
export const zielVon = ({ veranstaltungId, gliederungId }: Wo) =>
  gliederungId === null ? { veranstaltungId } : { veranstaltungId, gliederungId }

export async function requireBereich(actor: Actor, recht: Recht, bereich: z.infer<typeof bereichSchema>) {
  if ('veranstaltungId' in bereich) {
    requireVeranstaltung(actor, recht, bereich.veranstaltungId)
    return { veranstaltungId: bereich.veranstaltungId, gliederung: null }
  }
  const { veranstaltungId, gliederungId } = await requireManagedUnterveranstaltung(actor, recht, bereich.unterveranstaltungId)
  const gliederung = await prisma.gliederung.findUniqueOrThrow({
    where: { id: gliederungId },
    select: { id: true, name: true },
  })
  return { veranstaltungId, gliederung }
}

/** Bricht ab, wenn dem Account das Recht für die Rundmail fehlt. Ob es sie gibt, verrät die Antwort nicht. */
export async function requireRundmail(actor: Actor, recht: Recht, id: string) {
  const rundmail = await prisma.rundmail.findUnique({
    where: { id },
    select: {
      id: true,
      stand: true,
      veranstaltungId: true,
      gliederungId: true,
      gliederung: { select: { id: true, name: true } },
    },
  })
  if (rundmail === null || !hatRechtFuer(actor, recht, zielVon(rundmail))) {
    throw new TRPCError({ code: 'NOT_FOUND' })
  }
  return rundmail
}
