import type { Prisma } from '@prisma/client'

import config from '../../config.js'
import prisma from '../../prisma.js'
import { mailBild, standardRahmen, type Mailrahmen } from '../../util/mail.js'
import { titelbilder } from './inhalt.js'

export const standardAussehen = {
  logoId: null,
  farbe: standardRahmen.farbe,
  titelbild: 'steg',
  fussName: standardRahmen.fussName,
  grussformel: standardRahmen.gruss.join('\n'),
  grundNennen: true,
  gliederungName: true,
  gliederungTitelbild: true,
} satisfies Omit<Prisma.MailaussehenUncheckedCreateInput, 'veranstaltungId'>

export type Aussehen = Omit<Prisma.MailaussehenGetPayload<object>, 'veranstaltungId'>

const aussehenSelect = {
  logoId: true,
  farbe: true,
  titelbild: true,
  fussName: true,
  grussformel: true,
  grundNennen: true,
  gliederungName: true,
  gliederungTitelbild: true,
} satisfies Prisma.MailaussehenSelect

export async function ladeAussehen(veranstaltungId: string): Promise<Aussehen> {
  const gespeichert = await prisma.mailaussehen.findUnique({ where: { veranstaltungId }, select: aussehenSelect })
  return gespeichert ?? standardAussehen
}

export const bildAdresse = (id: string) => `${config.clientUrl}/api/mail/bild/${id}`

function titelbildAdresse(titelbild: string, standard: string): string {
  if (titelbild === 'ohne') return ''
  if (titelbild === 'standard') return standard === 'standard' ? '' : titelbildAdresse(standard, 'ohne')
  return titelbilder.some(({ wert }) => wert === titelbild) ? mailBild(`${titelbild}.jpg`) : bildAdresse(titelbild)
}

type Rahmenangaben = {
  veranstaltung: string
  titelbild: string
  grund: string
  vorschautext?: string
  /** Gesetzt, wenn eine Gliederung schreibt */
  gliederung?: { name: string; schreibt: string }
}

/** Übersetzt das Aussehen der Veranstaltung in den Rahmen einer E-Mail */
export function rahmenFuer(
  aussehen: Aussehen,
  { veranstaltung, titelbild, grund, vorschautext = '', gliederung }: Rahmenangaben
): Mailrahmen {
  const eigenerName = gliederung !== undefined && aussehen.gliederungName
  return {
    kopf: eigenerName ? gliederung.name : veranstaltung,
    farbe: aussehen.farbe,
    logo: aussehen.logoId === null ? mailBild('logo.png') : bildAdresse(aussehen.logoId),
    titelbild: titelbildAdresse(
      gliederung !== undefined && !aussehen.gliederungTitelbild && titelbild !== 'ohne' ? 'standard' : titelbild,
      aussehen.titelbild
    ),
    gruss: gliederung
      ? ['Viele Grüße', [gliederung.schreibt, gliederung.name].filter(Boolean).join(', ')]
      : aussehen.grussformel.split('\n'),
    fussName: eigenerName ? gliederung.name : aussehen.fussName,
    grund: aussehen.grundNennen ? grund : '',
    vorschautext,
    mitAnrede: false,
  }
}
