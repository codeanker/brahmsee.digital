import type { PrismaClient } from '@prisma/client'

import { alsDatum, beginn, testLogins, veranstaltungsname } from './daten.js'
import type { Seeder } from './index.js'

const groessen = [
  ...[0, 0, 2, 4, 5, 3].map((reserve, i) => ({
    name: ['98/104', '110/116', '122/128', '134/140', '146/152', '158/164'][i]!,
    kinder: true,
    reserve,
  })),
  ...[3, 5, 7, 5, 3, 1, 1].map((reserve, i) => ({
    name: ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL'][i]!,
    kinder: false,
    reserve,
  })),
]

/** Größen aus dem Feld, mit dem die Frage gestellt wurde, bevor es T-Shirts als eigenen Bereich gab */
const frueher: Record<string, string> = { '128': '122/128', '140': '134/140', '152': '146/152', '164': '158/164' }

const kindergroesse = ['122/128', '134/140', '146/152', '134/140', '146/152', '158/164', '134/140', '98/104']
const crewgroesse = ['M', 'L', 'S', 'M', 'XL', 'L', 'M', 'S', 'XXL', 'L', 'M', 'XS']

/** Angebot mit Größen und die Bestellungen aus den Anmeldungen. Bei der Druckerei ist noch nichts bestellt. */
const createTshirts: Seeder = async (prisma: PrismaClient) => {
  const veranstaltung = await prisma.veranstaltung.findFirstOrThrow({
    where: { name: veranstaltungsname },
    select: { id: true, tshirts: { select: { veranstaltungId: true } } },
  })
  if (veranstaltung.tshirts !== null) return
  const veranstaltungId = veranstaltung.id

  await prisma.tshirtAngebot.create({
    data: {
      veranstaltungId,
      aktiv: true,
      bezeichnung: `T-Shirt ${veranstaltungsname}`,
      bestellschluss: alsDatum(beginn.subtract(24, 'day')),
      text: 'Das T-Shirt zum Landeskindertreffen, Baumwolle, dunkelgrün. Ausgabe vor Ort bei deiner Gliederung.',
      preisVorbestellt: 1200,
      preisVorOrt: 1300,
      druckerei: 'Textildruck',
      lieferungBis: alsDatum(beginn.subtract(7, 'day')),
      groessen: { create: groessen.map((groesse, position) => ({ ...groesse, position })) },
    },
  })
  const angelegt = await prisma.tshirtGroesse.findMany({ where: { veranstaltungId } })
  const idVon = (name: string | undefined) => angelegt.find((groesse) => groesse.name === name)?.id

  // Das frühere Feld bleibt mit seinen Antworten stehen, im Formular fragt jetzt der neue Bereich
  const name = 'Frühere T-Shirt-Größe'
  await prisma.customField.updateMany({
    where: { name: 'T-Shirt-Größe', veranstaltungId },
    data: { name, positions: ['INTERN_ANMELDUNG'], required: false },
  })
  const feld = { name, veranstaltungId }

  const anmeldungen = await prisma.anmeldung.findMany({
    where: { unterveranstaltung: { veranstaltungId }, tshirtBestellt: false },
    orderBy: { id: 'asc' },
    select: {
      id: true,
      account: { select: { email: true } },
      unterveranstaltung: { select: { type: true } },
      customFieldValues: { where: { field: feld }, select: { value: true } },
    },
  })
  for (const [i, { id, account, unterveranstaltung, customFieldValues }] of anmeldungen.entries()) {
    const crew = unterveranstaltung.type === 'CREW'
    const antwort = customFieldValues[0]?.value
    const name =
      typeof antwort === 'string' ? (frueher[antwort] ?? antwort) : (crew ? crewgroesse : kindergroesse)[i % (crew ? 12 : 8)]
    // Einige kommen ohne T-Shirt, bei anderen fehlt noch die Größe. Die Testfamilie hat beides angegeben.
    const familie = account?.email === testLogins.teilnehmer.email
    const ohne = !familie && !crew && i % 9 === 4
    const fehlt = !familie && !ohne && i % 25 === 7
    await prisma.anmeldung.update({
      where: { id },
      data: { tshirtBestellt: !ohne, tshirtGroesseId: ohne || fehlt ? null : idVon(name) },
    })
  }
}

export default createTshirts
