import type { Prisma } from '@prisma/client'

import { formatCent } from '@codeanker/helpers'

import prisma from '../../prisma.js'
import logActivity from '../../util/activity.js'
import { heute } from '../../util/zugriff.js'
import { ladeAnspruch } from '../abrechnung/laden.js'
import { sendeZurAnmeldung } from '../email/automatisch.js'

type Angaben = Pick<Prisma.AnmeldungUncheckedUpdateManyInput, 'abmeldegrund' | 'stornoAbweichend' | 'abweichungBegruendung'> & {
  abgemeldetAm: Date
}

/**
 * Storniert eine Anmeldung und bestätigt das per E-Mail. Wer das darf, prüft der Aufrufer. Das Abmeldedatum steht nur
 * bei bestätigten Anmeldungen, ohne Bestätigung fällt kein Storno an.
 */
export async function stornieren(anmeldungId: string, accountId: string, angaben: Angaben = { abgemeldetAm: heute() }) {
  const { count } = await prisma.anmeldung.updateMany({
    where: { id: anmeldungId, status: 'BESTAETIGT' },
    data: { ...angaben, status: 'STORNIERT' },
  })
  if (count === 0) {
    const offene = await prisma.anmeldung.updateMany({
      where: { id: anmeldungId, status: { not: 'STORNIERT' } },
      data: { status: 'STORNIERT', abgemeldetAm: null },
    })
    // Jemand anderes war schneller, die E-Mail ist schon unterwegs
    if (offene.count === 0) return
  }

  await logActivity({
    type: 'UPDATE',
    description: 'Anmeldung storniert',
    subjectType: 'anmeldung',
    subjectId: anmeldungId,
    causerId: accountId,
  })

  const { anspruch } = await ladeAnspruch(anmeldungId)
  await sendeZurAnmeldung('ANMELDUNG_STORNIERT', anmeldungId, {
    texte: { storno: anspruch.storno > 0 ? formatCent(anspruch.storno) : '' },
  })
}
