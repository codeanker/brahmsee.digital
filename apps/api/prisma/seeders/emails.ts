import type { Prisma, PrismaClient } from '@prisma/client'

import { dayjs } from '@codeanker/helpers'

import { ladeEmpfaenger } from '../../src/services/email/empfaenger.js'
import { baue, leereAuswahl, type Auswahl, type MailInhalt } from '../../src/services/email/inhalt.js'
import { startvorlagen } from '../../src/services/email/standardtexte.js'
import { ladeMailVeranstaltung } from '../../src/services/email/werte.js'

import { edv, testLogins, veranstaltungsname } from './daten.js'
import type { Seeder } from './index.js'

const { titel, absatz, angaben, knopf, dokument } = baue

type Mail = {
  betreff: string
  vorschautext?: string
  inhalt: MailInhalt
  titelbild?: string
  auswahl?: Partial<Auswahl>
  /** Schreibt die Gliederung und nicht der Landesverband */
  gliederung?: boolean
  /** Vor wie vielen Tagen sie rausging */
  gesendet?: number
  /** In wie vielen Tagen sie rausgeht */
  geplant?: number
  fehler?: string[]
}

const vorlage = (index: number) => {
  const { betreff, vorschautext, inhalt, titelbild } = startvorlagen[index]!
  return { betreff, vorschautext, inhalt, titelbild }
}

const mails: Mail[] = [
  vorlage(0),
  { ...vorlage(1), auswahl: { fotoFehlt: true }, geplant: 20 },
  {
    betreff: 'Aufbau ab Mittwoch',
    inhalt: dokument(
      titel('Aufbau ab Mittwoch'),
      absatz('Moin {vorname},'),
      absatz('wer kann, kommt schon am Mittwoch. Für Essen und einen Schlafplatz ist gesorgt.'),
      angaben([
        ['Treffpunkt', 'Haupthaus'],
        ['Uhrzeit', '10 Uhr'],
      ])
    ),
    auswahl: { gruppe: 'CREW' },
    gesendet: 3,
  },
  {
    betreff: 'Programm steht online',
    vorschautext: 'Floßbau, Nachtwanderung und Lagerfeuer',
    titelbild: 'abend',
    inhalt: dokument(
      titel('Das Programm steht online'),
      absatz('Moin {vorname},'),
      absatz('das Programm für „{veranstaltung}“ ist fertig. Floßbau, Nachtwanderung und Lagerfeuer sind dabei.'),
      knopf('Programm ansehen', 'PROGRAMM')
    ),
    gesendet: 9,
    fehler: ['Adresse gibt es nicht', 'Postfach voll', 'Adresse unvollständig', 'Vom Mailanbieter abgelehnt'],
  },
  {
    betreff: 'Zahlung über die Gliederung',
    titelbild: 'ohne',
    inhalt: dokument(
      titel('So läuft die Zahlung'),
      absatz('Moin {vorname},'),
      absatz('den Beitrag für {kinder} sammelt eure Gliederung ein. Bitte überweist nichts an den Landesverband.')
    ),
    gesendet: 24,
  },
  {
    betreff: 'Abfahrt am Freitag',
    gliederung: true,
    inhalt: dokument(
      titel('Der Bus fährt um 15:30 Uhr'),
      absatz('Moin {vorname},'),
      absatz('wir treffen uns am Freitag um 15:15 Uhr am Busbahnhof Eckernförde. Der Bus fährt pünktlich um 15:30 Uhr ab.'),
      angaben([
        ['Treffpunkt', 'Busbahnhof Eckernförde'],
        ['Uhrzeit', '15:15 Uhr'],
        ['Rückkehr', 'Montag, gegen 12:30 Uhr'],
      ]),
      absatz('Bitte bring die unterschriebene Badeerlaubnis für {kinder} mit. Du findest sie zum Ausdrucken beim Ticket.'),
      knopf('Zu den Tickets', 'TICKETS')
    ),
  },
  {
    betreff: 'Treffen zum Kennenlernen',
    gliederung: true,
    titelbild: 'zelt',
    inhalt: dokument(
      titel('Wir lernen uns kennen'),
      absatz('Moin {vorname},'),
      absatz('vor der Fahrt treffen wir uns im Vereinsheim. {kinder} und du seid herzlich eingeladen.')
    ),
    gesendet: 6,
  },
]

/** Rundmails in allen Ständen. Verschickt wird dabei nichts, die Empfangenden stehen nur in der Datenbank. */
const createEmails: Seeder = async (prisma: PrismaClient) => {
  const { id: veranstaltungId } = await prisma.veranstaltung.findFirstOrThrow({
    where: { name: veranstaltungsname },
    select: { id: true },
  })
  if ((await prisma.rundmail.count({ where: { veranstaltungId } })) > 0) return

  const [veranstaltung, eckernfoerde, admin, leitung] = await Promise.all([
    ladeMailVeranstaltung(veranstaltungId),
    prisma.gliederung.findUniqueOrThrow({ where: { edv: edv.eckernfoerde }, select: { id: true, name: true } }),
    prisma.account.findUniqueOrThrow({ where: { email: testLogins.admin.email }, select: { id: true } }),
    prisma.account.findUniqueOrThrow({ where: { email: testLogins.gliederung.email }, select: { id: true } }),
  ])

  for (const { gliederung, gesendet, geplant, fehler = [], auswahl, inhalt, ...mail } of mails) {
    const schreibt = gliederung ? eckernfoerde : null
    const vonId = gliederung ? leitung.id : admin.id
    const gewaehlt: Auswahl = { ...leereAuswahl, ...auswahl }
    const gesendetAm = gesendet === undefined ? null : dayjs().subtract(gesendet, 'day').hour(10).minute(2).toDate()
    const { empfaenger } = await ladeEmpfaenger(veranstaltung, schreibt, gewaehlt, false)
    await prisma.rundmail.create({
      data: {
        ...mail,
        veranstaltungId,
        gliederungId: schreibt?.id,
        inhalt: inhalt as unknown as Prisma.InputJsonValue,
        auswahl: { ...gewaehlt },
        antwortAn: gliederung ? 'fahrten@example.org' : 'orga@example.org',
        stand: gesendetAm ? 'GESENDET' : geplant ? 'GEPLANT' : 'ENTWURF',
        geplantFuer: geplant ? dayjs().add(geplant, 'day').hour(18).minute(0).second(0).toDate() : null,
        gesendetAm,
        createdById: vonId,
        gesendetVonId: gesendetAm || geplant ? vonId : null,
        empfaenger: {
          create: (gesendetAm ? empfaenger : []).map(({ werte, ...person }, index: number) => ({
            ...person,
            werte: werte as unknown as Prisma.InputJsonValue,
            stand: index < fehler.length ? ('FEHLGESCHLAGEN' as const) : ('ZUGESTELLT' as const),
            grund: fehler[index],
            standSeit: gesendetAm ?? undefined,
          })),
        },
      },
    })
  }
}

export default createEmails
