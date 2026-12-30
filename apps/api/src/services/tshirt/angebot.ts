import type { UnterveranstaltungType } from '@prisma/client'
import { TRPCError } from '@trpc/server'

import prisma from '../../prisma.js'
import { heute } from '../../util/zugriff.js'
import { getFileUrl } from '../file/helpers/getFileUrl.js'
import { tshirtPreis } from './rechnen.js'

const angebotSelect = {
  bezeichnung: true,
  text: true,
  bestellschluss: true,
  preisVorbestellt: true,
  crewKostenlos: true,
  imBeitragEnthalten: true,
  motiv: true,
  groessen: {
    where: { aktiv: true },
    orderBy: [{ position: 'asc' as const }, { id: 'asc' as const }],
    select: { id: true, name: true, kinder: true },
  },
  /** Ist bei der Druckerei bestellt, stehen die Größen fest */
  buchungen: { where: { art: 'BESTELLUNG' as const }, take: 1, select: { id: true } },
}

/** Das T-Shirt, wie es im Formular und beim Ticket steht. Ohne Angebot `null`. */
export async function ladeAngebot(veranstaltungId: string, type: UnterveranstaltungType) {
  const angebot = await prisma.tshirtAngebot.findUnique({
    where: { veranstaltungId, aktiv: true },
    select: angebotSelect,
  })
  if (angebot === null || angebot.groessen.length === 0) return null
  const { buchungen, motiv, bestellschluss, bezeichnung, text, groessen } = angebot
  const bestellt = buchungen.length > 0
  return {
    bezeichnung,
    text,
    bestellschluss,
    groessen,
    motivUrl: motiv?.uploaded ? await getFileUrl(motiv) : null,
    preis: tshirtPreis(angebot, type),
    /** Neue Bestellungen und andere Größen sind möglich */
    offen: !bestellt && (bestellschluss === null || heute() <= bestellschluss),
    /** Eine fehlende Größe lässt sich nachtragen, bis bei der Druckerei bestellt ist */
    nachtragbar: !bestellt,
  }
}

type Angebot = NonNullable<Awaited<ReturnType<typeof ladeAngebot>>>

export function requireGroesse(angebot: Angebot, groesseId: string | null) {
  if (groesseId !== null && !angebot.groessen.some(({ id }) => id === groesseId)) {
    throw new TRPCError({ code: 'BAD_REQUEST', message: 'Diese Größe gibt es nicht.' })
  }
}

/** Prüft die Antwort im Anmeldeformular. Solange bestellt werden kann, ist eine Antwort Pflicht. */
export async function tshirtAusAnmeldung(
  { veranstaltungId, type }: { veranstaltungId: string; type: UnterveranstaltungType },
  tshirt: { groesseId: string | null } | undefined
) {
  const angebot = await ladeAngebot(veranstaltungId, type)
  if (!angebot?.offen) {
    if (tshirt?.groesseId) {
      throw new TRPCError({ code: 'BAD_REQUEST', message: 'T-Shirts lassen sich nicht mehr bestellen.' })
    }
    return {}
  }
  if (tshirt === undefined) {
    throw new TRPCError({ code: 'BAD_REQUEST', message: 'Wähle eine T-Shirt-Größe oder „Ohne T-Shirt“.' })
  }
  requireGroesse(angebot, tshirt.groesseId)
  return { tshirtBestellt: tshirt.groesseId !== null, tshirtGroesseId: tshirt.groesseId }
}
