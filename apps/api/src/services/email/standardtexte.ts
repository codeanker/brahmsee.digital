import type { MailAnlass } from '@prisma/client'

import { baue, type MailInhalt } from './inhalt.js'

const { titel, absatz, angaben, knopf, ticket, konto, dokument } = baue

type Text = { aktiv: boolean; betreff: string; inhalt: MailInhalt }

/** Texte der automatischen E-Mails, solange eine Veranstaltung keine eigenen hat */
export const standardtexte: Record<MailAnlass, Text> = {
  ANMELDUNG_EINGEGANGEN: {
    aktiv: true,
    betreff: 'Anmeldung für {veranstaltung} eingegangen',
    inhalt: dokument(
      titel('Die Anmeldung ist da'),
      absatz('Moin {vorname},'),
      absatz('danke für die Anmeldung von {kinderVoll} für „{veranstaltung}“. {gliederung} prüft sie. Sobald sie bestätigt ist, bekommst du eine weitere E-Mail.'),
      absatz('Es fehlt noch ein Foto von {fotoFehlt}. Du kannst es bis zum {meldeschluss} hochladen und austauschen.'),
      knopf('Foto hochladen', 'FOTO'),
      konto()
    ),
  },
  ANMELDUNG_BESTAETIGT: {
    aktiv: true,
    betreff: '{kinder} ist dabei: {veranstaltung}',
    inhalt: dokument(
      titel('{kinder} ist dabei'),
      absatz('Moin {vorname},'),
      absatz('{gliederung} hat die Anmeldung von {kinder} bestätigt. Hier ist das Ticket.'),
      ticket(),
      knopf('Ticket öffnen', 'TICKETS'),
      absatz('Es fehlt noch ein Foto von {fotoFehlt}. Du kannst es bis zum {meldeschluss} beim Ticket hochladen.')
    ),
  },
  ANMELDUNG_ABGELEHNT: {
    aktiv: true,
    betreff: 'Anmeldung für {veranstaltung} abgelehnt',
    inhalt: dokument(
      titel('Die Anmeldung wurde abgelehnt'),
      absatz('Moin {vorname},'),
      absatz('{gliederung} hat die Anmeldung von {kinderVoll} für „{veranstaltung}“ abgelehnt.'),
      absatz('Begründung: {begruendung}'),
      absatz('Bei Fragen wende dich bitte an deine Gliederung.')
    ),
  },
  ANMELDUNG_STORNIERT: {
    aktiv: true,
    betreff: 'Anmeldung für {veranstaltung} storniert',
    inhalt: dokument(
      titel('Die Anmeldung ist storniert'),
      absatz('Moin {vorname},'),
      absatz('{kinderVoll} ist von „{veranstaltung}“ abgemeldet.'),
      absatz('Nach der Storno-Regel fallen {storno} an. Die Abrechnung läuft über deine Gliederung.'),
      absatz('Bei Fragen wende dich bitte an deine Gliederung.')
    ),
  },
  FOTO_FEHLT: {
    aktiv: true,
    betreff: 'Foto für {veranstaltung} fehlt noch',
    inhalt: dokument(
      titel('Es fehlt noch ein Foto'),
      absatz('Moin {vorname},'),
      absatz('für die Anmeldung von {fotoFehlt} fehlt noch ein Foto. Du kannst es bis zum {meldeschluss} hochladen und austauschen.'),
      knopf('Foto hochladen', 'FOTO')
    ),
  },
  REISEKOSTENFORMULAR: {
    aktiv: true,
    betreff: 'Dein Reisekostenformular',
    inhalt: dokument(
      titel('Dein Reisekostenformular'),
      absatz('Moin {vorname},'),
      absatz('{anlassDerFahrt} Das Formular ist schon für dich vorbereitet.'),
      angaben([
        ['Transportiert', '{transportiert}'],
        ['Satz', '{satz}'],
        ['Abgeben bis', '{abgabeBis}'],
      ]),
      absatz('{nachricht}'),
      knopf('Formular öffnen', 'FORMULAR')
    ),
  },
  REISEKOSTEN_FREIGEGEBEN: {
    aktiv: true,
    betreff: 'Deine Abrechnung ist freigegeben',
    inhalt: dokument(
      titel('Deine Abrechnung ist freigegeben'),
      absatz('Moin {vorname},'),
      absatz('„{betreffDerAbrechnung}“ ist freigegeben.'),
      angaben([
        ['Betrag', '{betrag}'],
        ['Auszahlung', '{auszahlung}'],
      ]),
      absatz('{nachricht}')
    ),
  },
  NEUE_ANMELDUNG: {
    aktiv: false,
    betreff: 'Neue Anmeldungen für {veranstaltung}: {anzahl}',
    inhalt: dokument(
      titel('Neue Anmeldungen: {anzahl}'),
      absatz('Moin {vorname},'),
      absatz('seit gestern haben sich für „{veranstaltung}“ angemeldet: {namen}.'),
      knopf('Anmeldungen ansehen', 'ANMELDUNGEN')
    ),
  },
}

type Vorlage = {
  id: string
  name: string
  beschreibung: string
  betreff: string
  vorschautext: string
  titelbild: string
  programmhinweis: boolean
  inhalt: MailInhalt
}

/** Vorlagen für den Anfang. Angelegt werden sie in der Migration, danach lassen sie sich ändern. */
export const startvorlagen: Vorlage[] = [
  {
    id: '01980000-0000-7000-8000-000000000101',
    name: 'Kurz vor der Veranstaltung',
    beschreibung: 'Packliste, Anreise und Ansprechperson',
    betreff: 'Packliste und Abfahrtszeiten',
    vorschautext: 'Das Wichtigste für die Anreise am {beginn}',
    titelbild: 'standard',
    programmhinweis: false,
    inhalt: dokument(
      titel('Bald geht es los'),
      absatz('Moin {vorname},'),
      absatz('am {beginn} beginnt „{veranstaltung}“. Hier steht das Wichtigste für {kinder}.'),
      angaben([
        ['Beginn', '{beginn}'],
        ['Ende', '{ende}'],
        ['Ort', '{ort}'],
      ]),
      absatz('Bitte packt Schlafsack, Badesachen und Regenjacke ein. Die ganze Packliste und die Abfahrtszeit eurer Gliederung findest du beim Ticket.'),
      knopf('Zu den Tickets', 'TICKETS')
    ),
  },
  {
    id: '01980000-0000-7000-8000-000000000102',
    name: 'Fotos fehlen noch',
    beschreibung: 'Geht an alle ohne Foto',
    betreff: 'Es fehlt noch ein Foto',
    vorschautext: 'Bitte bis zum {meldeschluss} hochladen',
    titelbild: 'ohne',
    programmhinweis: false,
    inhalt: dokument(
      titel('Es fehlt noch ein Foto'),
      absatz('Moin {vorname},'),
      absatz('für {fotoFehlt} fehlt noch ein Foto. Wir brauchen es für den Ausweis vor Ort.'),
      knopf('Foto hochladen', 'FOTO')
    ),
  },
  {
    id: '01980000-0000-7000-8000-000000000103',
    name: 'Elternabend',
    beschreibung: 'Datum, Ort und Themen',
    betreff: 'Einladung zum Elternabend',
    vorschautext: '',
    titelbild: 'ohne',
    programmhinweis: false,
    inhalt: dokument(
      titel('Einladung zum Elternabend'),
      absatz('Moin {vorname},'),
      absatz('vor „{veranstaltung}“ treffen wir uns, um eure Fragen zu klären.'),
      angaben([
        ['Datum', 'Bitte eintragen'],
        ['Ort', 'Bitte eintragen'],
        ['Themen', 'Anreise, Packliste, Notfälle'],
      ])
    ),
  },
  {
    id: '01980000-0000-7000-8000-000000000104',
    name: 'Programmänderung',
    beschreibung: 'Was sich ändert und ab wann',
    betreff: 'Änderung im Programm',
    vorschautext: '',
    titelbild: 'abend',
    programmhinweis: true,
    inhalt: dokument(
      titel('Im Programm ändert sich etwas'),
      absatz('Moin {vorname},'),
      absatz('bei „{veranstaltung}“ ändert sich Folgendes:'),
      angaben([
        ['Bisher', 'Bitte eintragen'],
        ['Neu', 'Bitte eintragen'],
      ]),
      knopf('Programm ansehen', 'PROGRAMM')
    ),
  },
  {
    id: '01980000-0000-7000-8000-000000000105',
    name: 'Danke und Rückblick',
    beschreibung: 'Nach der Veranstaltung',
    betreff: 'Danke, dass ihr dabei wart',
    vorschautext: '',
    titelbild: 'tipi',
    programmhinweis: false,
    inhalt: dokument(
      titel('Danke, dass ihr dabei wart'),
      absatz('Moin {vorname},'),
      absatz('„{veranstaltung}“ ist vorbei. Wir hoffen, ihr hattet eine gute Zeit.')
    ),
  },
  {
    id: '01980000-0000-7000-8000-000000000106',
    name: 'Leere E-Mail',
    beschreibung: 'Nur Kopf und Fußzeile',
    betreff: '',
    vorschautext: '',
    titelbild: 'ohne',
    programmhinweis: false,
    inhalt: dokument(absatz('Moin {vorname},'), { type: 'paragraph' }),
  },
]
