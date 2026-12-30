import type { RolleGeltung } from '@prisma/client'
import { TRPCError } from '@trpc/server'

import { ordneRechte } from '../../rechte.js'
import { hatRechtFuer, type Actor } from '../../util/zugriff.js'

export type VergabeZiel = { veranstaltungId: string | null } | { gliederungId: string }

/** Rechte des Accounts am Ziel, zusammen aus allen seinen Rollen dort */
function rechteAm(actor: Actor, ziel: VergabeZiel) {
  return new Set(
    actor.zugriffe.flatMap((zugriff) => {
      const passt =
        zugriff.ziel.art === 'plattform' ||
        ('gliederungId' in ziel
          ? zugriff.ziel.art === 'gliederung' && zugriff.ziel.gliederungId === ziel.gliederungId
          : zugriff.ziel.art === 'veranstaltung' && zugriff.ziel.veranstaltungId === ziel.veranstaltungId)
      return passt ? zugriff.rechte : []
    })
  )
}

/**
 * System Admins vergeben jede Rolle. Alle anderen brauchen „Einstellungen bearbeiten“ in der Veranstaltung oder
 * Gliederung und vergeben nur Rollen, deren Rechte sie dort selbst haben. So kann niemand Rechte weitergeben, die er
 * oder sie nicht hat.
 */
export function darfVergeben(
  actor: Actor,
  rolle: { geltung: RolleGeltung; rechte: readonly string[] },
  ziel: VergabeZiel
) {
  const passend =
    'gliederungId' in ziel
      ? rolle.geltung === 'GLIEDERUNG'
      : rolle.geltung === 'VERANSTALTUNG' || (rolle.geltung === 'PLATTFORM' && ziel.veranstaltungId === null)
  if (!passend) return false
  if (actor.account.role === 'ADMIN') return true
  if ('veranstaltungId' in ziel && ziel.veranstaltungId === null) return false

  const ort = 'gliederungId' in ziel ? ziel : { veranstaltungId: ziel.veranstaltungId ?? undefined }
  if (!hatRechtFuer(actor, 'einstellungen.bearbeiten', ort)) return false
  const eigene = rechteAm(actor, ziel)
  return ordneRechte(rolle.rechte).every((recht) => eigene.has(recht))
}

export function requireDarfVergeben(...[actor, rolle, ziel]: Parameters<typeof darfVergeben>) {
  if (!darfVergeben(actor, rolle, ziel)) {
    throw new TRPCError({ code: 'FORBIDDEN', message: 'Diese Rolle kannst du dort nicht vergeben oder ändern.' })
  }
}
