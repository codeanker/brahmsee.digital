import { randomUUID } from 'node:crypto'

import type { MailAnlass } from '@prisma/client'

import prisma from '../../prisma.js'
import { sendMail } from '../../util/mail.js'
import { bildAdresse, ladeAussehen, rahmenFuer, type Aussehen } from './aussehen.js'
import type { MailInhalt } from './inhalt.js'
import { inhaltSchema } from './inhaltSchema.js'
import { inhaltMjml, inhaltText, setzeEin, type Mailwerte } from './rendern.js'
import { standardtexte } from './standardtexte.js'
import { werteFuer } from './empfaenger.js'
import {
  fotoLink,
  kontoLinks,
  ladeMailVeranstaltung,
  mailAnmeldungSelect,
  gleicheAdresse,
  veranstaltungTexte,
  type MailVeranstaltung,
} from './werte.js'

/** Text einer automatischen E-Mail, ohne eigenen Eintrag die Vorgabe */
export async function ladeText(veranstaltungId: string, anlass: MailAnlass) {
  const eigener = await prisma.automatischeMail.findUnique({ where: { veranstaltungId_anlass: { veranstaltungId, anlass } } })
  const standard = standardtexte[anlass]
  return {
    aktiv: eigener?.aktiv ?? standard.aktiv,
    betreff: eigener?.betreff ?? standard.betreff,
    inhalt: eigener?.inhalt ? inhaltSchema.parse(eigener.inhalt) : standard.inhalt,
  }
}

/** Alles, was `sendMail` und die Vorschau für eine automatische E-Mail brauchen */
export function baueAutomatisch(
  text: { betreff: string; inhalt: MailInhalt },
  veranstaltung: MailVeranstaltung,
  aussehen: Aussehen,
  { grund, ...werte }: Mailwerte & { grund: string }
) {
  const alle: Mailwerte = { ...werte, texte: { ...veranstaltungTexte(veranstaltung), ...werte.texte } }
  return {
    subject: setzeEin(text.betreff, alle),
    template: 'rundmail',
    rahmen: rahmenFuer(aussehen, { veranstaltung: veranstaltung.name, titelbild: 'ohne', grund }),
    text: inhaltText(text.inhalt, alle),
    von: aussehen.fussName,
    variables: {
      inhalt: inhaltMjml(text.inhalt, alle, aussehen.farbe, bildAdresse),
      name: alle.texte.vorname ?? '',
      veranstaltung: veranstaltung.name,
      hostname: veranstaltung.hostname?.hostname ?? 'brahmsee.digital',
    },
  }
}

type Automatisch = {
  anlass: MailAnlass
  veranstaltungId: string
  an: string
  werte: Mailwerte & { grund: string }
  /** Auch wenn die E-Mail abgeschaltet ist, z.B. weil ein Code darin steht */
  trotzdem?: boolean
}

/** Schickt eine automatische E-Mail. Die Antwort sagt, ob sie rausgegangen ist. */
export async function sendeAutomatisch({ anlass, veranstaltungId, an, werte, trotzdem = false }: Automatisch) {
  const text = await ladeText(veranstaltungId, anlass)
  if (!text.aktiv && !trotzdem) return false
  const [veranstaltung, aussehen] = await Promise.all([ladeMailVeranstaltung(veranstaltungId), ladeAussehen(veranstaltungId)])
  const mail = await sendMail({
    to: an,
    categories: ['automatisch', anlass.toLowerCase()],
    vertraulich: true,
    ...baueAutomatisch(text, veranstaltung, aussehen, werte),
  })
  return mail !== undefined
}

type AnmeldungAnlass = Extract<MailAnlass, `ANMELDUNG_${string}` | 'FOTO_FEHLT'>

type Zusatz = Pick<Mailwerte, 'texte' | 'konto'> & {
  /** Der Empfänger bekommt die E-Mail, auch wenn sie abgeschaltet ist */
  trotzdem?: boolean
}

/** Schickt eine E-Mail zu einer Anmeldung an die Adresse, die in ihr steht */
export async function sendeZurAnmeldung(
  anlass: AnmeldungAnlass,
  anmeldungId: string,
  { texte = {}, konto, trotzdem }: Partial<Zusatz> = {}
) {
  const { unterveranstaltung, ...rest } = await prisma.anmeldung.findUniqueOrThrow({
    where: { id: anmeldungId },
    select: {
      ...mailAnmeldungSelect,
      unterveranstaltung: { select: { ...mailAnmeldungSelect.unterveranstaltung.select, veranstaltungId: true } },
    },
  })
  const anmeldung = { ...rest, unterveranstaltung }
  const { person, account } = anmeldung
  const an = person.email.trim()
  if (an === '') return false
  const abbestellt = [account, person.account].some(
    (eintrag) => gleicheAdresse(eintrag?.email, an) && eintrag?.benachrichtigungen === false
  )
  if (anlass === 'ANMELDUNG_BESTAETIGT' && abbestellt) return false

  const { veranstaltungId } = unterveranstaltung
  const veranstaltung = await ladeMailVeranstaltung(veranstaltungId)
  if (anlass === 'FOTO_FEHLT' && !veranstaltung.fotoAbfragen) return false
  const { grund, tickets, ...personen } = werteFuer([anmeldung], an, veranstaltung)
  const links = kontoLinks([anmeldungId], veranstaltung)
  delete links.FOTO
  if (veranstaltung.fotoAbfragen && person.photoId === null) {
    let { accessToken } = anmeldung
    if (accessToken === null) {
      accessToken = randomUUID()
      await prisma.anmeldung.update({ where: { id: anmeldungId }, data: { accessToken } })
    }
    links.FOTO = fotoLink(unterveranstaltung.id, anmeldungId, accessToken)
  }
  return sendeAutomatisch({
    anlass,
    veranstaltungId,
    an,
    trotzdem,
    werte: { texte: { ...personen, ...texte }, links, konto, grund, tickets },
  })
}
