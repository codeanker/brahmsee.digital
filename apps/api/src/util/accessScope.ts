import type { Prisma } from '@prisma/client'
import { TRPCError } from '@trpc/server'

import prisma from '../prisma.js'
import type { Recht, Stufe } from '../rechte.js'
import { geltungsbereich, type Actor, type RechtOderIrgendeins } from './zugriff.js'

/** Trifft auf jeden Datensatz zu. Ein leeres Objekt lässt Prisma in einer Liste mit `OR` weg, dann fehlt alles. */
const alle = { id: { not: '' } }

/**
 * Ausschreibungen, für die der Account das Recht hat: über die gesamte Plattform, die Veranstaltung oder die Gliederung.
 */
export function managedUnterveranstaltungWhere(
  actor: Actor,
  recht: RechtOderIrgendeins
): Prisma.UnterveranstaltungWhereInput {
  const { plattform, veranstaltungIds, gliederungIds } = geltungsbereich(actor, recht)
  if (plattform) return alle
  return { OR: [{ veranstaltungId: { in: veranstaltungIds } }, { gliederungId: { in: gliederungIds } }] }
}

/**
 * Anmeldungen, für die der Account das Recht hat. Die eigenen gehören nicht automatisch dazu.
 */
export function managedAnmeldungWhere(actor: Actor, recht: RechtOderIrgendeins): Prisma.AnmeldungWhereInput {
  return { unterveranstaltung: managedUnterveranstaltungWhere(actor, recht) }
}

/**
 * Anmeldungen, die der Account sehen oder deren Angaben er pflegen darf: die verwalteten und die selbst angelegten.
 */
export function accessibleAnmeldungWhere(actor: Actor, stufe: Stufe): Prisma.AnmeldungWhereInput {
  return { OR: [{ accountId: actor.accountId }, managedAnmeldungWhere(actor, `anmeldungen.${stufe}`)] }
}

/** Die eigene Person, die im Profil angelegten und alle, die über das Konto angemeldet wurden */
export function eigenePersonWhere(accountId: string): Prisma.PersonWhereInput {
  return { OR: [{ account: { id: accountId } }, { verwaltetVonId: accountId }, { anmeldungen: { some: { accountId } } }] }
}

function personMitRechtWhere(actor: Actor, recht: Recht): Prisma.PersonWhereInput[] {
  const { plattform, gliederungIds } = geltungsbereich(actor, recht)
  if (plattform) return [alle]
  return [{ anmeldungen: { some: managedAnmeldungWhere(actor, recht) } }, { gliederungId: { in: gliederungIds } }]
}

/**
 * Personen, die der Account sehen oder pflegen darf: sich selbst, die im Profil angelegten, die Personen aus
 * verwalteten Anmeldungen und die Mitglieder einer Gliederung, für die er das Recht hat.
 */
export function accessiblePersonWhere(actor: Actor, stufe: Stufe): Prisma.PersonWhereInput {
  return {
    OR: [
      eigenePersonWhere(actor.accountId),
      { anmeldungen: { some: managedAnmeldungWhere(actor, `anmeldungen.${stufe}`) } },
      ...personMitRechtWhere(actor, `personen.${stufe}`),
    ],
  }
}

/** Personen, deren Angaben aus einem bestimmten Bereich der Account sehen darf */
export function personMitAngabenWhere(actor: Actor, recht: Recht): Prisma.PersonWhereInput {
  return { OR: [eigenePersonWhere(actor.accountId), ...personMitRechtWhere(actor, recht)] }
}

/**
 * Bricht ab, wenn dem Account das Recht für die Ausschreibung fehlt. Ob es sie gibt, verrät die Antwort nicht.
 */
export async function requireManagedUnterveranstaltung(
  actor: Actor,
  recht: RechtOderIrgendeins,
  unterveranstaltungId: string
) {
  const unterveranstaltung = await prisma.unterveranstaltung.findFirst({
    where: { AND: [{ id: unterveranstaltungId }, managedUnterveranstaltungWhere(actor, recht)] },
    select: { id: true, veranstaltungId: true, gliederungId: true },
  })
  if (unterveranstaltung === null) {
    throw new TRPCError({ code: 'NOT_FOUND' })
  }
  return unterveranstaltung
}

/**
 * Bricht ab, wenn dem Account das Recht für die Anmeldung fehlt.
 */
export async function requireManagedAnmeldung(actor: Actor, recht: Recht, anmeldungId: string) {
  const anmeldung = await prisma.anmeldung.findFirst({
    where: { AND: [{ id: anmeldungId }, managedAnmeldungWhere(actor, recht)] },
    select: { id: true, status: true, unterveranstaltungId: true },
  })
  if (anmeldung === null) {
    throw new TRPCError({ code: 'NOT_FOUND' })
  }
  return anmeldung
}

/**
 * Bricht ab, wenn der Account das Feld nicht ändern darf. Felder der Veranstaltung ändert nur, wer eine Rolle in der
 * Veranstaltung hat, Felder einer Ausschreibung auch deren Gliederung.
 */
export async function requireManagedCustomField(actor: Actor, fieldId: string) {
  const recht = 'einstellungen.bearbeiten'
  const { plattform, veranstaltungIds } = geltungsbereich(actor, recht)
  const field = await prisma.customField.findFirst({
    where: {
      id: fieldId,
      OR: [
        { unterveranstaltung: managedUnterveranstaltungWhere(actor, recht) },
        { veranstaltung: plattform ? alle : { id: { in: veranstaltungIds } } },
      ],
    },
    select: { id: true, unterveranstaltungId: true, veranstaltungId: true },
  })
  if (field === null) {
    throw new TRPCError({ code: 'NOT_FOUND' })
  }
  return field
}

/** Fragen im Formular einer Ausschreibung. Die Felder der Veranstaltung gelten für alle Gliederungen, die Crew hat eigene. */
export const fragenWhere = (unterveranstaltungId: string): Prisma.CustomFieldWhereInput => ({
  OR: [
    { unterveranstaltungId },
    { veranstaltung: { unterveranstaltungen: { some: { id: unterveranstaltungId, type: { not: 'CREW' } } } } },
  ],
})

/**
 * Liefert die Felder und bricht ab, wenn eins davon weder zur Ausschreibung noch zu deren Veranstaltung gehört.
 */
export async function requireFieldsOfUnterveranstaltung(unterveranstaltungId: string, fieldIds: string[]) {
  const ids = Array.from(new Set(fieldIds))
  const felder = await prisma.customField.findMany({
    where: {
      id: { in: ids },
      OR: [
        { unterveranstaltungId },
        { veranstaltung: { unterveranstaltungen: { some: { id: unterveranstaltungId } } } },
      ],
    },
    select: { id: true, name: true, type: true, options: true },
  })
  if (felder.length !== ids.length) {
    throw new TRPCError({ code: 'BAD_REQUEST', message: 'Ein Feld gehört nicht zu dieser Ausschreibung.' })
  }
  return felder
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
      tshirtAngebot: { is: null },
      beleg: { is: null },
      rundmailAnhang: { is: null },
      mailbild: { is: null },
    },
  })
  if (count !== ids.length) {
    throw new TRPCError({ code: 'BAD_REQUEST', message: 'Diese Datei kann hier nicht verwendet werden.' })
  }
}
