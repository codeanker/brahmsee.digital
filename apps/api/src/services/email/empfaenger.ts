import type { Prisma } from '@prisma/client'
import z from 'zod'

import { dayjs } from '@codeanker/helpers'

import prisma from '../../prisma.js'
import { bestaetigterZugriff, giltHeute, heute } from '../../util/zugriff.js'
import { aufzaehlung, vollerName, type Auswahl } from './inhalt.js'
import type { Mailticket } from './rendern.js'
import {
  anrede,
  gleicheAdresse,
  mailAnmeldungSelect,
  personenTexte,
  ticketsFuer,
  type MailAnmeldung,
  type MailVeranstaltung,
} from './werte.js'

/** Was je Adresse in der E-Mail steht. Wird mit der Empfängerin gespeichert, damit der Bericht zeigt, was ankam. */
export type Empfaengerwerte = {
  vorname: string
  kinder: string
  kinderVoll: string
  gliederung: string
  fotoFehlt: string
  /** Fehlt bei Ansprechpersonen, dann gilt der der Veranstaltung */
  meldeschluss?: string
  grund: string
  tickets: Mailticket[]
}

export type Empfaenger = {
  email: string
  name: string
  werte: Empfaengerwerte
  anmeldungIds: string[]
  gliederungIds: string[]
}

type Ergebnis = {
  personen: number
  empfaenger: Empfaenger[]
  ohneAdresse: { anmeldungId: string; name: string; gliederung: string }[]
  /** Personen, deren Konto keine Hinweise zum Programm möchte */
  abbestellt: number
}

/** Anmeldungen der Auswahl. Schreibt eine Gliederung, sind es immer nur die aus ihren Ausschreibungen. */
export function auswahlWhere(
  veranstaltung: Pick<MailVeranstaltung, 'id' | 'beginn'>,
  gliederungId: string | null,
  auswahl: Auswahl
): Prisma.AnmeldungWhereInput {
  const gliederungen = gliederungId === null ? auswahl.gliederungIds : [gliederungId]
  // Einzeln gewählt werden kann jede Anmeldung, auch die der Crew
  const einzeln = auswahl.anmeldungIds.length > 0
  const unterveranstaltung: Prisma.UnterveranstaltungWhereInput = {
    veranstaltungId: veranstaltung.id,
    ...(!einzeln && { type: auswahl.gruppe === 'CREW' ? 'CREW' : 'GLIEDERUNG' }),
    ...(gliederungen.length > 0 && { gliederungId: { in: gliederungen } }),
  }
  if (einzeln) return { id: { in: auswahl.anmeldungIds }, unterveranstaltung }

  const { alterVon, alterBis, essgewohnheit, intoleranz } = auswahl
  const geburtstag: Prisma.DateTimeNullableFilter = {
    ...(alterVon !== null && { lte: dayjs(veranstaltung.beginn).subtract(alterVon, 'years').toDate() }),
    ...(alterBis !== null && { gt: dayjs(veranstaltung.beginn).subtract(alterBis + 1, 'years').toDate() }),
  }
  return {
    status: auswahl.status,
    unterveranstaltung: {
      ...unterveranstaltung,
      // Fragt die Veranstaltung kein Foto ab, fehlt auch keins. Eine ältere geplante E-Mail geht dann an niemanden.
      ...(auswahl.fotoFehlt && { veranstaltung: { fotoAbfragen: true } }),
    },
    ...(auswahl.tshirtFehlt && { tshirtBestellt: true, tshirtGroesseId: null }),
    person: {
      ...(auswahl.fotoFehlt && { photoId: null }),
      ...((alterVon !== null || alterBis !== null) && { birthday: geburtstag }),
      ...(essgewohnheit !== null && { essgewohnheit }),
      ...(intoleranz !== null && { nahrungsmittelIntoleranzen: { has: intoleranz } }),
    },
  }
}

const gueltig = (email: string) => z.string().email().safeParse(email).success

/** Die Adresse aus der Anmeldung, bei Kindern die der Eltern. Fehlt sie, die des Kontos. */
function adresse({ person, account }: MailAnmeldung) {
  return [person.email, account?.email ?? '', person.account?.email ?? '']
    .map((email) => email.trim().toLowerCase())
    .find(gueltig)
}

const moechteNicht = ({ account, person }: MailAnmeldung, email: string) =>
  [account, person.account].some((konto) => gleicheAdresse(konto?.email, email) && konto?.benachrichtigungen === false)

function grundFuer(anmeldungen: readonly MailAnmeldung[], veranstaltung: string, gliederung?: string) {
  const crew = anmeldungen.every(({ unterveranstaltung }) => unterveranstaltung.type === 'CREW')
  if (crew) return `Du bekommst diese E-Mail, weil du bei „${veranstaltung}“ in der Crew bist.`
  const namen = vollerName(anmeldungen.map(({ person }) => person))
  const ueber = gliederung ? ` über ${gliederung}` : ''
  return `Du bekommst diese E-Mail, weil ${namen}${ueber} für „${veranstaltung}“ angemeldet ${anmeldungen.length > 1 ? 'sind' : 'ist'}.`
}

export function werteFuer(anmeldungen: MailAnmeldung[], email: string, veranstaltung: MailVeranstaltung, gliederung?: string) {
  const { kinder = '', kinderVoll = '', gliederung: namen = '', fotoFehlt = '', meldeschluss } = personenTexte(anmeldungen)
  return {
    vorname: anrede(anmeldungen, email, veranstaltung.beginn),
    kinder,
    kinderVoll,
    gliederung: namen,
    fotoFehlt,
    meldeschluss,
    grund: grundFuer(anmeldungen, veranstaltung.name, gliederung),
    tickets: ticketsFuer(
      anmeldungen.filter(({ status }) => status === 'BESTAETIGT'),
      veranstaltung
    ),
  } satisfies Empfaengerwerte
}

/** Konten, die eine Gliederung verwalten und deren Zugriff bestätigt ist */
export async function ansprechpersonen(veranstaltungId: string, gliederungIds: string[]) {
  const zugriffe = await prisma.gliederungToAccount.findMany({
    where: {
      ...bestaetigterZugriff,
      account: { status: 'AKTIV', role: 'GLIEDERUNG_ADMIN' },
      gliederung: { unterveranstaltungen: { some: { veranstaltungId, type: 'GLIEDERUNG' } } },
      ...(gliederungIds.length > 0 && { gliederungId: { in: gliederungIds } }),
    },
    orderBy: [{ gliederung: { name: 'asc' } }, { id: 'asc' }],
    select: {
      von: true,
      bis: true,
      gliederung: { select: { id: true, name: true } },
      account: { select: { email: true, person: { select: { firstname: true, lastname: true } } } },
    },
  })
  const tag = heute()
  return zugriffe.filter((zugriff) => giltHeute(zugriff, tag))
}

async function ladeAnsprechpersonen(veranstaltung: MailVeranstaltung, auswahl: Auswahl): Promise<Ergebnis> {
  const nachAdresse = new Map<string, Empfaenger & { gliederungen: string[] }>()
  for (const { account, gliederung } of await ansprechpersonen(veranstaltung.id, auswahl.gliederungIds)) {
    const email = account.email.trim().toLowerCase()
    const { firstname, lastname } = account.person
    const eintrag = nachAdresse.get(email) ?? {
      email,
      name: `${firstname} ${lastname}`,
      werte: { vorname: firstname, kinder: '', kinderVoll: '', gliederung: '', fotoFehlt: '', grund: '', tickets: [] },
      anmeldungIds: [],
      gliederungIds: [],
      gliederungen: [],
    }
    eintrag.gliederungIds.push(gliederung.id)
    eintrag.gliederungen.push(gliederung.name)
    nachAdresse.set(email, eintrag)
  }
  const empfaenger = Array.from(nachAdresse.values(), ({ gliederungen, ...eintrag }) => {
    const gliederung = aufzaehlung(gliederungen)
    const grund = `Du bekommst diese E-Mail, weil du Ansprechperson für ${gliederung} bist.`
    return { ...eintrag, werte: { ...eintrag.werte, gliederung, grund } }
  })
  return { personen: empfaenger.length, empfaenger, ohneAdresse: [], abbestellt: 0 }
}

/** Fasst die gewählten Personen nach Adresse zusammen, Geschwister bekommen so eine gemeinsame E-Mail */
export async function ladeEmpfaenger(
  veranstaltung: MailVeranstaltung,
  gliederung: { id: string; name: string } | null,
  auswahl: Auswahl,
  programmhinweis: boolean
): Promise<Ergebnis> {
  // Ansprechpersonen anderer Gliederungen erreicht nur der Landesverband
  if (auswahl.gruppe === 'GLIEDERUNGEN') {
    return gliederung === null
      ? ladeAnsprechpersonen(veranstaltung, auswahl)
      : { personen: 0, empfaenger: [], ohneAdresse: [], abbestellt: 0 }
  }
  const anmeldungen = await prisma.anmeldung.findMany({
    where: auswahlWhere(veranstaltung, gliederung?.id ?? null, auswahl),
    orderBy: [{ person: { lastname: 'asc' } }, { person: { firstname: 'asc' } }, { id: 'asc' }],
    select: mailAnmeldungSelect,
  })
  const nachAdresse = new Map<string, MailAnmeldung[]>()
  const ohneAdresse: Ergebnis['ohneAdresse'] = []
  let abbestellt = 0
  for (const anmeldung of anmeldungen) {
    const { person, unterveranstaltung } = anmeldung
    const email = adresse(anmeldung)
    if (email === undefined) {
      const name = `${person.firstname} ${person.lastname}`
      ohneAdresse.push({ anmeldungId: anmeldung.id, name, gliederung: unterveranstaltung.gliederung.name })
    } else if (programmhinweis && moechteNicht(anmeldung, email)) {
      abbestellt++
    } else {
      nachAdresse.set(email, [...(nachAdresse.get(email) ?? []), anmeldung])
    }
  }
  const empfaenger = Array.from(nachAdresse, ([email, gruppe]) => ({
    email,
    name: vollerName(gruppe.map(({ person }) => person)),
    werte: werteFuer(gruppe, email, veranstaltung, gliederung?.name),
    anmeldungIds: gruppe.map(({ id }) => id),
    gliederungIds: [...new Set(gruppe.map(({ unterveranstaltung }) => unterveranstaltung.gliederungId))],
  }))
  return { personen: anmeldungen.length, empfaenger, ohneAdresse, abbestellt }
}
