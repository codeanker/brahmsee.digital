import { GliederungAccountRole, Role, type Prisma } from '@prisma/client'
import { TRPCError } from '@trpc/server'

import prisma from '../prisma.js'

/**
 * Der Teil des Kontexts, von dem die Rechte abhängen.
 */
export type Actor = { accountId: string; account: { role: Role } }

/**
 * Gliederungen, die der Account verwaltet. Eine Anfrage zählt erst, wenn sie bestätigt ist.
 */
export function managedGliederungWhere(accountId: string): Prisma.GliederungWhereInput {
  return {
    GliederungToAccount: {
      some: {
        accountId,
        role: GliederungAccountRole.DELEGATIONSLEITER,
        confirmedByGliederung: true,
        confirmByGliederungToken: null,
      },
    },
  }
}

/**
 * Ausschreibungen, die der Account verwaltet: ADMIN alle, GLIEDERUNG_ADMIN die der eigenen Gliederung.
 */
export function managedUnterveranstaltungWhere({ accountId, account }: Actor): Prisma.UnterveranstaltungWhereInput {
  switch (account.role) {
    case Role.ADMIN:
      return {}
    case Role.GLIEDERUNG_ADMIN:
      return { gliederung: managedGliederungWhere(accountId) }
    default:
      throw new TRPCError({ code: 'FORBIDDEN' })
  }
}

/**
 * Anmeldungen, über die der Account entscheidet. Die eigenen gehören nicht automatisch dazu.
 */
export function managedAnmeldungWhere(actor: Actor): Prisma.AnmeldungWhereInput {
  return actor.account.role === Role.ADMIN ? {} : { unterveranstaltung: managedUnterveranstaltungWhere(actor) }
}

/**
 * Anmeldungen, die der Account sehen und deren Angaben er pflegen darf: die verwalteten und die selbst angelegten.
 */
export function accessibleAnmeldungWhere(actor: Actor): Prisma.AnmeldungWhereInput {
  switch (actor.account.role) {
    case Role.ADMIN:
      return {}
    case Role.GLIEDERUNG_ADMIN:
      return { OR: [{ accountId: actor.accountId }, managedAnmeldungWhere(actor)] }
    default:
      return { accountId: actor.accountId }
  }
}

/** Die eigene Person, die im Profil angelegten und alle, die über das Konto angemeldet wurden */
export function eigenePersonWhere(accountId: string): Prisma.PersonWhereInput {
  return { OR: [{ account: { id: accountId } }, { verwaltetVonId: accountId }, { anmeldungen: { some: { accountId } } }] }
}

/**
 * Personen, die der Account sehen und pflegen darf: sich selbst, die im Profil angelegten, die Personen aus
 * zugänglichen Anmeldungen und als GLIEDERUNG_ADMIN die Mitglieder der eigenen Gliederung.
 */
export function accessiblePersonWhere(actor: Actor): Prisma.PersonWhereInput {
  if (actor.account.role === Role.ADMIN) {
    return {}
  }

  const where = [eigenePersonWhere(actor.accountId)]
  if (actor.account.role === Role.GLIEDERUNG_ADMIN) {
    where.push(
      { anmeldungen: { some: managedAnmeldungWhere(actor) } },
      { gliederung: managedGliederungWhere(actor.accountId) }
    )
  }
  return { OR: where }
}

/**
 * Bricht ab, wenn der Account die Ausschreibung nicht verwaltet. Ob es sie gibt, verrät die Antwort nicht.
 */
export async function requireManagedUnterveranstaltung(actor: Actor, unterveranstaltungId: string) {
  const unterveranstaltung = await prisma.unterveranstaltung.findFirst({
    where: { AND: [{ id: unterveranstaltungId }, managedUnterveranstaltungWhere(actor)] },
    select: { id: true, veranstaltungId: true, gliederungId: true },
  })
  if (unterveranstaltung === null) {
    throw new TRPCError({ code: 'NOT_FOUND' })
  }
  return unterveranstaltung
}

/**
 * Bricht ab, wenn der Account über die Anmeldung nicht entscheiden darf.
 */
export async function requireManagedAnmeldung(actor: Actor, anmeldungId: string) {
  const anmeldung = await prisma.anmeldung.findFirst({
    where: { AND: [{ id: anmeldungId }, managedAnmeldungWhere(actor)] },
    select: { id: true, status: true, unterveranstaltungId: true },
  })
  if (anmeldung === null) {
    throw new TRPCError({ code: 'NOT_FOUND' })
  }
  return anmeldung
}

/**
 * Bricht ab, wenn das Feld nicht zu einer verwalteten Ausschreibung gehört. Felder der Veranstaltung ändert nur ADMIN.
 */
export async function requireManagedCustomField(actor: Actor, fieldId: string) {
  const field = await prisma.customField.findFirst({
    where: {
      id: fieldId,
      ...(actor.account.role === Role.ADMIN ? {} : { unterveranstaltung: managedUnterveranstaltungWhere(actor) }),
    },
    select: { id: true, unterveranstaltungId: true },
  })
  if (field === null) {
    throw new TRPCError({ code: 'NOT_FOUND' })
  }
  return field
}

/**
 * Bricht ab, wenn ein Feld weder zur Ausschreibung noch zu deren Veranstaltung gehört.
 */
export async function requireFieldsOfUnterveranstaltung(unterveranstaltungId: string, fieldIds: string[]) {
  const ids = Array.from(new Set(fieldIds))
  const count = await prisma.customField.count({
    where: {
      id: { in: ids },
      OR: [
        { unterveranstaltungId },
        { veranstaltung: { unterveranstaltungen: { some: { id: unterveranstaltungId } } } },
      ],
    },
  })
  if (count !== ids.length) {
    throw new TRPCError({ code: 'BAD_REQUEST', message: 'Ein Feld gehört nicht zu dieser Ausschreibung.' })
  }
}

/**
 * Bricht ab, wenn eine Datei nicht vom Account hochgeladen wurde oder schon verwendet wird. Ohne Login ist
 * `accountId` null.
 */
export async function requireOwnNewFiles(accountId: string | null, fileIds: string[]) {
  const ids = Array.from(new Set(fileIds))
  const count = await prisma.file.count({
    where: {
      id: { in: ids },
      uploadedById: accountId,
      UnterveranstaltungDocument: { is: null },
      UnterveranstaltungLandingImages: { none: {} },
      Persons: { none: {} },
    },
  })
  if (count !== ids.length) {
    throw new TRPCError({ code: 'BAD_REQUEST', message: 'Diese Datei kann hier nicht verwendet werden.' })
  }
}
