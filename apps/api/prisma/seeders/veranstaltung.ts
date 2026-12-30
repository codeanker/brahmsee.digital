import { MahlzeitType, PrismaClient, type Prisma } from '@prisma/client'
import { randomUUID } from 'node:crypto'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

import { uploadDir } from '../../src/services/file/helpers/getFileUrl.js'
import logActivity from '../../src/util/activity.js'

import {
  alsDatum,
  beginn,
  edv,
  ende,
  testLogins,
  vergangenerBeginn,
  vergangenerName,
  veranstaltungsname,
} from './daten.js'
import type { Seeder } from './index.js'

const texte = {
  beschreibung: 'Vier Tage am See mit Spielen, Lagerfeuer und Nachtwanderung.',
  zielgruppe: '6 bis 13 Jahre',
  datenschutz:
    '<p>Wir speichern die Angaben aus der Anmeldung, um das Landeskindertreffen zu planen und durchzuführen. Nach der Abrechnung werden sie gelöscht.</p>',
  teilnahmeBedingungen:
    '<p>Jede Gliederung stellt für je acht Kinder mindestens eine Betreuungsperson. Die Abrechnung erfolgt nach der Veranstaltung über die Gliederung.</p>',
  teilnahmeBedingungenPublic:
    '<p>Die Anmeldung ist verbindlich, sobald sie bestätigt ist. Alle Kinder müssen mindestens das Seepferdchen haben.</p>',
}

const landingSettings = (
  ort: string
): Prisma.UnterveranstaltungLandingSettingsCreateWithoutUnterveranstaltungInput => ({
  heroTitle: 'Vier Tage Brahmsee',
  heroSubtitle: `Wir fahren mit der DLRG-Jugend ${ort} zum Landeskindertreffen. Komm mit!`,
  eventDetailsTitle: 'Das erwartet dein Kind',
  eventDetailsContent:
    '<p>Wir fahren gemeinsam zum Landeskindertreffen. Tagsüber gibt es Wasserspiele und Werkstätten, abends sitzen wir am Lagerfeuer.</p>',
  miscellaneousVisible: true,
  miscellaneousTitle: 'Drei Gründe mitzukommen',
  miscellaneousSubtitle: 'Das erwartet dich',
  miscellaneousItems: {
    create: [
      { title: 'Direkt am Wasser', content: 'Vom Zelt sind es zwei Minuten bis zur Badestelle.' },
      { title: 'Neue Leute', content: 'Kinder aus ganz Schleswig-Holstein sind dabei.' },
      { title: 'Alles organisiert', content: 'Anreise, Essen und Betreuung sind im Beitrag enthalten.' },
    ],
  },
  faqVisible: true,
  faqEmail: testLogins.gliederung.email,
})

const fragen = [
  {
    name: 'Anreise',
    faqs: [
      ['Wie kommen die Kinder zum Brahmsee?', 'Wir fahren gemeinsam mit dem Bus ab der Wache.'],
      ['Kann ich mein Kind später bringen?', 'Ja. Schreib die Ankunftszeit bitte in die Bemerkung der Anmeldung.'],
    ],
  },
  {
    name: 'Vor Ort',
    faqs: [
      ['Wo schlafen die Kinder?', 'In Gruppenzelten auf dem Gelände des Waldheims.'],
      ['Gibt es vegetarisches Essen?', 'Ja. Gib die Essgewohnheit bei der Anmeldung an.'],
    ],
  },
  { name: 'Gepäck', faqs: [['Was muss mit?', 'Die Packliste liegt bei den Dokumenten zum Ticket.']] },
]

/** Kleinste gültige PDF-Datei mit einer leeren Seite */
const leeresPdf = `%PDF-1.4
1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj
2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj
3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]>>endobj
trailer<</Root 1 0 R>>
%%EOF
`

async function createDokument(prisma: PrismaClient, unterveranstaltungId: string, name: string) {
  const key = randomUUID()
  await mkdir(uploadDir, { recursive: true })
  await writeFile(join(uploadDir, key), leeresPdf)
  await prisma.unterveranstaltungDocument.create({
    data: {
      name,
      unterveranstaltung: { connect: { id: unterveranstaltungId } },
      file: {
        create: {
          provider: 'LOCAL',
          key,
          filename: `${name}.pdf`,
          mimetype: 'application/pdf',
          size: leeresPdf.length,
          uploaded: true,
          uploadedAt: new Date(),
          uploadedBy: { connect: { email: testLogins.gliederung.email } },
        },
      },
    },
  })
}

/** Frühstück ab dem zweiten Tag, Abendessen bis zum vorletzten */
function mahlzeiten() {
  const tage = Array.from({ length: ende.diff(beginn, 'day') + 1 }, (_, i) => i)
  return tage.flatMap((i) => {
    const arten: MahlzeitType[] = []
    if (i > 0) arten.push('FRUEHSTUECK', 'MITTAGESSEN')
    if (i < tage.length - 1) arten.push('ABENDESSEN')
    return arten.map((type) => ({ type, date: alsDatum(beginn.add(i, 'day')) }))
  })
}

const createVeranstaltung: Seeder = async (prisma: PrismaClient) => {
  if ((await prisma.veranstaltung.findFirst({ where: { name: veranstaltungsname } })) !== null) return

  const name = 'localhost:8080'
  const hostname =
    (await prisma.hostname.findFirst({ where: { hostname: name } })) ??
    (await prisma.hostname.create({ data: { hostname: name } }))
  const ortsname = 'Waldheim am Brahmsee'
  const ort =
    (await prisma.ort.findFirst({ where: { name: ortsname } })) ??
    (await prisma.ort.create({
      data: {
        name: ortsname,
        address: {
          create: { street: 'Am Waldheim', streetNumber: '1', zip: '24631', city: 'Langwedel', country: 'DE' },
        },
      },
    }))

  const fristen = {
    meldebeginn: beginn.subtract(5, 'month').toDate(),
    meldeschluss: beginn.subtract(6, 'week').toDate(),
  }
  const ausschreibung = (nummer: string, ortsgruppe: string, maxTeilnehmende: number, teilnahmegebuehr: number) => ({
    ...fristen,
    maxTeilnehmende,
    teilnahmegebuehr,
    veroeffentlicht: true,
    beschreibung: `Fahrt der Gliederung ${ortsgruppe}`,
    bedingungen:
      '<p>Die Anmeldung ist verbindlich, sobald wir sie bestätigt haben. Bei einer Absage nach dem Meldeschluss behalten wir die Hälfte des Beitrags ein.</p>',
    gliederung: { connect: { edv: nummer } },
    landingSettings: { create: landingSettings(ortsgruppe) },
  })

  const { id } = await prisma.veranstaltung.create({
    data: {
      ...texte,
      ...fristen,
      name: veranstaltungsname,
      beginn: alsDatum(beginn),
      ende: alsDatum(ende),
      maxTeilnehmende: 300,
      teilnahmegebuehr: 65,
      hostname: { connect: { id: hostname.id } },
      ort: { connect: { id: ort.id } },
      mahlzeiten: { create: mahlzeiten() },
      customFields: {
        create: [
          {
            name: 'Schwimmabzeichen',
            description: 'Welches Abzeichen hat dein Kind zuletzt gemacht?',
            type: 'BASIC_SELECT',
            required: true,
            options: ['Noch keins', 'Seepferdchen', 'Bronze', 'Silber', 'Gold'],
            positions: ['PUBLIC_ANMELDUNG', 'INTERN_ANMELDUNG'],
            order: 1,
          },
          {
            name: 'T-Shirt-Größe',
            type: 'BASIC_SELECT',
            required: true,
            options: ['128', '140', '152', '164', 'S', 'M', 'L'],
            positions: ['PUBLIC_ANMELDUNG', 'INTERN_ANMELDUNG'],
            order: 2,
          },
          {
            name: 'Fotos veröffentlichen',
            description: 'Dürfen wir Fotos deines Kindes veröffentlichen?',
            type: 'BASIC_SWITCH',
            positions: ['PUBLIC_ANMELDUNG', 'INTERN_ANMELDUNG'],
            order: 3,
          },
          { name: 'Zeltwunsch', type: 'BASIC_INPUT', positions: ['PUBLIC_ANMELDUNG', 'INTERN_ANMELDUNG'], order: 4 },
          { name: 'Vermerk der Leitung', type: 'BASIC_TEXT_AREA', positions: ['INTERN_ANMELDUNG'], order: 5 },
        ],
      },
      unterveranstaltungen: {
        create: [
          ausschreibung(edv.eckernfoerde, 'Eckernförde', 50, 65),
          ausschreibung(edv.nortorf, 'Nortorf', 40, 70),
          ausschreibung(edv.preetz, 'Preetz', 25, 65),
          { ...ausschreibung(edv.landesverband, 'Schleswig-Holstein', 60, 0), type: 'CREW', beschreibung: 'Crew' },
        ],
      },
    },
    select: { id: true },
  })

  // Vergangene Veranstaltung ohne Anmeldungen, damit die Liste beide Zustände zeigt
  await prisma.veranstaltung.create({
    data: {
      ...texte,
      name: vergangenerName,
      beginn: alsDatum(vergangenerBeginn),
      ende: alsDatum(vergangenerBeginn.add(3, 'day')),
      meldebeginn: vergangenerBeginn.subtract(5, 'month').toDate(),
      meldeschluss: vergangenerBeginn.subtract(6, 'week').toDate(),
      maxTeilnehmende: 280,
      teilnahmegebuehr: 60,
      hostname: { connect: { id: hostname.id } },
      ort: { connect: { id: ort.id } },
    },
  })

  const eckernfoerde = await prisma.unterveranstaltung.findFirstOrThrow({
    where: { veranstaltungId: id, gliederung: { edv: edv.eckernfoerde } },
    select: { id: true },
  })
  await prisma.customField.create({
    data: {
      name: 'Zustieg',
      type: 'BASIC_RADIO',
      required: true,
      options: ['Eckernförde', 'Gettorf'],
      positions: ['PUBLIC_ANMELDUNG', 'INTERN_ANMELDUNG'],
      order: 1,
      unterveranstaltungId: eckernfoerde.id,
    },
  })
  let position = 0
  for (const { name: kategorie, faqs } of fragen) {
    await prisma.faqCategory.create({
      data: {
        name: kategorie,
        unterveranstaltungId: eckernfoerde.id,
        faqs: {
          create: faqs.map(([question, answer]) => ({
            question: question!,
            answer: answer!,
            position: position++,
            unterveranstaltung: { connect: { id: eckernfoerde.id } },
          })),
        },
      },
    })
  }
  await createDokument(prisma, eckernfoerde.id, 'Badeerlaubnis')
  await createDokument(prisma, eckernfoerde.id, 'Packliste')

  const admin = await prisma.account.findUniqueOrThrow({ where: { email: testLogins.admin.email } })
  await prisma.anmeldungLink.create({
    data: {
      unterveranstaltungId: eckernfoerde.id,
      comment: 'Geschwisterkind, nachträglich',
      accessToken: randomUUID(),
      createdById: admin.id,
    },
  })

  await logActivity({
    type: 'CREATE',
    subjectType: 'veranstaltung',
    subjectId: id,
    description: 'Veranstaltung angelegt',
  })
}

export default createVeranstaltung
