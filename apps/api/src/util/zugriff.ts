import { GliederungAccountRole, type Prisma, type Role } from '@prisma/client'
import { TRPCError } from '@trpc/server'

import { alleRechte, ordneRechte, type Recht } from '../rechte.js'

/** Wofür eine Rolle gilt. `plattform` umfasst alle Veranstaltungen und alle Gliederungen. */
export type Ziel =
  | { art: 'plattform' }
  | { art: 'veranstaltung'; veranstaltungId: string }
  | { art: 'gliederung'; gliederungId: string }

export type Zugriff = { rolleId: string | null; ziel: Ziel; rechte: readonly Recht[] }

/** Der Teil des Kontexts, von dem die Rechte abhängen. */
export type Actor = { accountId: string; account: { role: Role }; zugriffe: readonly Zugriff[] }

/** Zugriffe auf eine Gliederung zählen erst, wenn sie bestätigt sind. */
export const bestaetigterZugriff = {
  role: GliederungAccountRole.DELEGATIONSLEITER,
  confirmedByGliederung: true,
  confirmByGliederungToken: null,
} satisfies Prisma.GliederungToAccountWhereInput

const heuteInBerlin = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' })

/** Der heutige Tag als Datum, so wie Postgres einen Tag ohne Uhrzeit liefert */
export function heute(jetzt = new Date()) {
  return new Date(heuteInBerlin.format(jetzt))
}

/** Der erste und der letzte Tag gehören dazu. */
export function giltHeute({ von, bis }: { von: Date | null; bis: Date | null }, tag = heute()) {
  return (von === null || von <= tag) && (bis === null || bis >= tag)
}

export const zugriffSelect = {
  role: true,
  zugang: true,
  GliederungToAccount: {
    where: bestaetigterZugriff,
    orderBy: { id: 'asc' },
    select: { gliederungId: true, rolleId: true, von: true, bis: true, rolle: { select: { rechte: true } } },
  },
  rollen: {
    orderBy: { id: 'asc' },
    select: { veranstaltungId: true, rolleId: true, von: true, bis: true, rolle: { select: { rechte: true } } },
  },
} satisfies Prisma.AccountSelect

/** Alle Rollen eines Accounts, die heute gelten */
export function leseZugriffe(account: Prisma.AccountGetPayload<{ select: typeof zugriffSelect }>): Zugriff[] {
  // Der Login mit einem Code per E-Mail reicht nicht für die Verwaltung
  if (account.zugang !== 'VERWALTUNG') return []
  if (account.role === 'ADMIN') return [{ rolleId: null, ziel: { art: 'plattform' }, rechte: alleRechte }]

  const tag = heute()
  const gliederungen = account.role === 'GLIEDERUNG_ADMIN' ? account.GliederungToAccount : []
  return [
    ...account.rollen
      .filter((vergabe) => giltHeute(vergabe, tag))
      .map(({ rolleId, veranstaltungId, rolle }) => ({
        rolleId,
        ziel: veranstaltungId === null ? { art: 'plattform' as const } : { art: 'veranstaltung' as const, veranstaltungId },
        rechte: ordneRechte(rolle.rechte),
      })),
    ...gliederungen
      .filter((zugriff) => giltHeute(zugriff, tag))
      .map(({ rolleId, gliederungId, rolle }) => ({
        rolleId,
        ziel: { art: 'gliederung' as const, gliederungId },
        rechte: ordneRechte(rolle.rechte),
      })),
  ]
}

/** Ein Recht oder `*`, wenn irgendeine Rolle genügt */
export type RechtOderIrgendeins = Recht | '*'

function mit(actor: Actor, recht: RechtOderIrgendeins) {
  return actor.zugriffe.filter(({ rechte }) => (recht === '*' ? rechte.length > 0 : rechte.includes(recht)))
}

/** Wo der Account das Recht hat */
export function geltungsbereich(actor: Actor, recht: RechtOderIrgendeins) {
  const ziele = mit(actor, recht).map(({ ziel }) => ziel)
  return {
    plattform: ziele.some(({ art }) => art === 'plattform'),
    veranstaltungIds: ziele.flatMap((ziel) => (ziel.art === 'veranstaltung' ? [ziel.veranstaltungId] : [])),
    gliederungIds: ziele.flatMap((ziel) => (ziel.art === 'gliederung' ? [ziel.gliederungId] : [])),
  }
}

/** Hat der Account das Recht irgendwo? */
export function hatRecht(actor: Actor, recht: RechtOderIrgendeins) {
  return mit(actor, recht).length > 0
}

/** Hat der Account das Recht für die Veranstaltung oder für die Gliederung, die in ihr ausrichtet? */
export function hatRechtFuer(
  actor: Actor,
  recht: RechtOderIrgendeins,
  { veranstaltungId, gliederungId }: { veranstaltungId?: string; gliederungId?: string }
) {
  const bereich = geltungsbereich(actor, recht)
  return (
    bereich.plattform ||
    (veranstaltungId !== undefined && bereich.veranstaltungIds.includes(veranstaltungId)) ||
    (gliederungId !== undefined && bereich.gliederungIds.includes(gliederungId))
  )
}

/** Für alles, was die ganze Veranstaltung betrifft. Eine Rolle in einer Gliederung genügt dafür nicht. */
export function requireVeranstaltung(actor: Actor, recht: RechtOderIrgendeins, veranstaltungId: string) {
  if (!hatRechtFuer(actor, recht, { veranstaltungId })) {
    throw new TRPCError({ code: 'FORBIDDEN', message: 'Dafür fehlt dir das Recht in dieser Veranstaltung.' })
  }
}

/** Für alles, was über einzelne Veranstaltungen und Gliederungen hinausgeht */
export function requirePlattform(actor: Actor, recht: Recht) {
  if (!geltungsbereich(actor, recht).plattform) {
    throw new TRPCError({ code: 'FORBIDDEN', message: 'Dafür brauchst du eine Rolle für die gesamte Plattform.' })
  }
}

/** Die Gliederung, in der der Account das Recht hat. Bei mehreren die zuerst vergebene. */
export function requireGliederungId(actor: Actor, recht: RechtOderIrgendeins) {
  const [gliederungId] = geltungsbereich(actor, recht).gliederungIds
  if (gliederungId === undefined) {
    throw new TRPCError({ code: 'NOT_FOUND', message: 'Du hast keinen Zugriff auf eine Gliederung.' })
  }
  return gliederungId
}
