import type { Prisma } from '@prisma/client'

import { dayjs } from '@codeanker/helpers'

import config from '../../config.js'
import prisma from '../../prisma.js'
import { aufzaehlung, vollerName } from './inhalt.js'
import type { Mailwerte } from './rendern.js'

const tag = (datum: Date) => dayjs.utc(datum).format('dddd, D. MMMM')

const meldeschlussText = (zeitpunkt: Date) => dayjs(zeitpunkt).tz('Europe/Berlin').format('D. MMMM')

/** `beginn` und `ende` sind reine Tage in UTC, der Meldeschluss ist ein Zeitpunkt */
export function zeitraum(beginn: Date, ende: Date) {
  const [von, bis] = [dayjs.utc(beginn), dayjs.utc(ende)]
  if (von.isSame(bis, 'day')) return von.format('D. MMMM YYYY')
  if (von.isSame(bis, 'month')) return `${von.format('D.')} bis ${bis.format('D. MMMM YYYY')}`
  return `${von.format(von.isSame(bis, 'year') ? 'D. MMMM' : 'D. MMMM YYYY')} bis ${bis.format('D. MMMM YYYY')}`
}

export const mailVeranstaltungSelect = {
  id: true,
  name: true,
  beginn: true,
  ende: true,
  meldeschluss: true,
  fotoAbfragen: true,
  ort: { select: { name: true } },
  hostname: { select: { hostname: true } },
} satisfies Prisma.VeranstaltungSelect

export type MailVeranstaltung = Prisma.VeranstaltungGetPayload<{ select: typeof mailVeranstaltungSelect }>

export const ladeMailVeranstaltung = (id: string) =>
  prisma.veranstaltung.findUniqueOrThrow({ where: { id }, select: mailVeranstaltungSelect })

export const veranstaltungTexte = (veranstaltung: MailVeranstaltung): Mailwerte['texte'] => ({
  veranstaltung: veranstaltung.name,
  beginn: tag(veranstaltung.beginn),
  ende: tag(veranstaltung.ende),
  ort: veranstaltung.ort?.name ?? '',
  meldeschluss: meldeschlussText(veranstaltung.meldeschluss),
})

export const mailAnmeldungSelect = {
  id: true,
  accessToken: true,
  status: true,
  account: { select: { email: true, benachrichtigungen: true, person: { select: { firstname: true } } } },
  person: {
    select: {
      firstname: true,
      lastname: true,
      email: true,
      birthday: true,
      photoId: true,
      account: { select: { email: true, benachrichtigungen: true } },
      notfallkontakte: {
        where: { istErziehungsberechtigt: true },
        orderBy: { id: 'asc' },
        take: 1,
        select: { firstname: true },
      },
    },
  },
  unterveranstaltung: {
    select: {
      id: true,
      type: true,
      gliederungId: true,
      meldeschluss: true,
      gliederung: { select: { name: true } },
      veranstaltung: { select: { fotoAbfragen: true } },
    },
  },
} satisfies Prisma.AnmeldungSelect

export type MailAnmeldung = Prisma.AnmeldungGetPayload<{ select: typeof mailAnmeldungSelect }>

export const gleicheAdresse = (a: string | undefined, b: string) => a?.trim().toLowerCase() === b.trim().toLowerCase()

/** Mit welchem Vornamen die E-Mail beginnt. Kinder stehen mit der Adresse ihrer Eltern in der Anmeldung. */
export function anrede(anmeldungen: readonly MailAnmeldung[], email: string, beginn: Date): string {
  const konto = anmeldungen.find(({ account }) => gleicheAdresse(account?.email, email))
  if (konto?.account) return konto.account.person.firstname
  const volljaehrig = anmeldungen.find(
    ({ person }) => person.birthday === null || dayjs(beginn).diff(person.birthday, 'year') >= 18
  )
  if (volljaehrig) return volljaehrig.person.firstname
  return anmeldungen.flatMap(({ person }) => person.notfallkontakte)[0]?.firstname ?? 'zusammen'
}

const fehltFoto = ({ person, unterveranstaltung }: MailAnmeldung) =>
  unterveranstaltung.veranstaltung.fotoAbfragen && person.photoId === null

export function personenTexte(anmeldungen: readonly MailAnmeldung[]): Mailwerte['texte'] {
  const personen = anmeldungen.map(({ person }) => person)
  const [erste] = anmeldungen
  return {
    kinder: aufzaehlung(personen.map(({ firstname }) => firstname)),
    kinderVoll: vollerName(personen),
    fotoFehlt: aufzaehlung(anmeldungen.filter(fehltFoto).map(({ person }) => person.firstname)),
    gliederung: aufzaehlung([...new Set(anmeldungen.map(({ unterveranstaltung }) => unterveranstaltung.gliederung.name))]),
    // Die Ausschreibung kann früher schließen als die Veranstaltung
    ...(erste && { meldeschluss: meldeschlussText(erste.unterveranstaltung.meldeschluss) }),
  }
}

export const ticketsFuer = (anmeldungen: readonly MailAnmeldung[], veranstaltung: MailVeranstaltung) =>
  anmeldungen.map(({ person, unterveranstaltung }) => ({
    name: `${person.firstname} ${person.lastname}`,
    gliederung: unterveranstaltung.type === 'CREW' ? 'Crew' : unterveranstaltung.gliederung.name,
    wann: zeitraum(veranstaltung.beginn, veranstaltung.ende),
    wo: veranstaltung.ort?.name ?? '–',
  }))

const seite = (pfad: string) => `${config.clientUrl}/${pfad}`

/** Seiten, die alle mit einem Konto öffnen können. Ohne Link fällt der Knopf zum Foto weg. */
export const kontoLinks = (
  anmeldungIds: readonly string[],
  { fotoAbfragen }: Pick<MailVeranstaltung, 'fotoAbfragen'>
): Mailwerte['links'] => ({
  TICKETS: seite(anmeldungIds.length === 1 ? `tickets/${anmeldungIds[0]}` : 'tickets'),
  PROGRAMM: seite('programm'),
  ...(fotoAbfragen && { FOTO: seite('tickets') }),
})

/** Mit diesem Link lässt sich das Foto ohne Login hochladen. Er gehört nur in die E-Mail an die Familie. */
export const fotoLink = (unterveranstaltungId: string, anmeldungId: string, accessToken: string) =>
  seite(`ausschreibung/${unterveranstaltungId}/anmeldung/${anmeldungId}/foto-upload?accessToken=${accessToken}`)

export const seiten = { login: seite('login'), zuordnen: seite('my/anmeldung-zuordnen') }
