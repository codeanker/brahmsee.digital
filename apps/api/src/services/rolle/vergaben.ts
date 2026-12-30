import type { Prisma } from '@prisma/client'

import prisma from '../../prisma.js'
import { bestaetigterZugriff, giltHeute, heute } from '../../util/zugriff.js'
import { SYSTEM_ADMIN } from './rolle.schema.js'

const accountSelect = {
  id: true,
  email: true,
  lastLoginAt: true,
  person: { select: { firstname: true, lastname: true, photoId: true } },
} satisfies Prisma.AccountSelect

const rolleSelect = { id: true, name: true } satisfies Prisma.RolleSelect

/** Welche Vergaben geladen werden. Mit einer Veranstaltung gehören auch Rollen für alle Veranstaltungen dazu. */
export type Ausschnitt = { veranstaltungId?: string; gliederungId?: string; accountId?: string; rolleId?: string }

const ladeAdmins = (accountId?: string) =>
  prisma.account.findMany({ where: { id: accountId, role: 'ADMIN' }, select: accountSelect })

const ladeZugriffe = ({ gliederungId, accountId, rolleId }: Ausschnitt) =>
  prisma.gliederungToAccount.findMany({
    where: { ...bestaetigterZugriff, gliederungId, accountId, rolleId },
    select: {
      id: true,
      createdAt: true,
      confirmedAt: true,
      von: true,
      bis: true,
      account: { select: accountSelect },
      rolle: { select: rolleSelect },
      gliederung: { select: { id: true, name: true } },
    },
  })

const ladeRollenvergaben = ({ veranstaltungId, accountId, rolleId }: Ausschnitt) =>
  prisma.rollenvergabe.findMany({
    where: {
      accountId,
      rolleId,
      OR: veranstaltungId === undefined ? undefined : [{ veranstaltungId }, { veranstaltungId: null }],
    },
    select: {
      id: true,
      createdAt: true,
      von: true,
      bis: true,
      account: { select: accountSelect },
      rolle: { select: { ...rolleSelect, geltung: true } },
      veranstaltung: { select: { id: true, name: true } },
    },
  })

/**
 * Alle vergebenen Rollen in einer Liste: System Admins, Zugriffe auf Gliederungen und Rollen in Veranstaltungen. Sie
 * stehen in drei Tabellen, deshalb wird hier gefiltert und nicht in der Datenbank.
 */
export async function ladeVergaben(ausschnitt: Ausschnitt) {
  const { veranstaltungId, gliederungId, accountId, rolleId } = ausschnitt
  const mitAdmins = veranstaltungId === undefined && gliederungId === undefined && rolleId === undefined
  const [admins, zugriffe, rollen] = await Promise.all([
    mitAdmins ? ladeAdmins(accountId) : ([] as Awaited<ReturnType<typeof ladeAdmins>>),
    veranstaltungId === undefined ? ladeZugriffe(ausschnitt) : ([] as Awaited<ReturnType<typeof ladeZugriffe>>),
    gliederungId === undefined
      ? ladeRollenvergaben(ausschnitt)
      : ([] as Awaited<ReturnType<typeof ladeRollenvergaben>>),
  ])

  const tag = heute()
  const zeitraum = ({ von, bis }: { von: Date | null; bis: Date | null }) => ({
    von,
    bis,
    aktiv: giltHeute({ von, bis }, tag),
  })

  return [
    ...admins.map((account) => ({
      art: 'admin' as const,
      id: account.id,
      account,
      rolle: { id: null, name: SYSTEM_ADMIN },
      giltFuer: { art: 'plattform' as const, id: null, name: 'Gesamte Plattform' },
      seit: null,
      ...zeitraum({ von: null, bis: null }),
    })),
    ...rollen.map(({ id, account, createdAt, rolle, veranstaltung, von, bis }) => ({
      art: 'rolle' as const,
      id,
      account,
      rolle: { id: rolle.id, name: rolle.name },
      giltFuer: veranstaltung
        ? { art: 'veranstaltung' as const, ...veranstaltung }
        : {
            art: 'plattform' as const,
            id: null,
            name: rolle.geltung === 'PLATTFORM' ? 'Gesamte Plattform' : 'Alle Veranstaltungen',
          },
      seit: createdAt,
      ...zeitraum({ von, bis }),
    })),
    ...zugriffe.map(({ id, account, createdAt, confirmedAt, rolle, gliederung, von, bis }) => ({
      art: 'gliederung' as const,
      id: String(id),
      account,
      rolle,
      giltFuer: { art: 'gliederung' as const, ...gliederung },
      seit: confirmedAt ?? createdAt,
      ...zeitraum({ von, bis }),
    })),
  ]
}

export type Vergabe = Awaited<ReturnType<typeof ladeVergaben>>[number]
