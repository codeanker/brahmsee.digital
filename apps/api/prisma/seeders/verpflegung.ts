import type { MahlzeitType, PrismaClient } from '@prisma/client'

import { edv, veranstaltungsname } from './daten.js'
import type { Seeder } from './index.js'

const schichten: { type: MahlzeitType; von: string; bis: string }[] = [
  { type: 'FRUEHSTUECK', von: '08:00', bis: '08:45' },
  { type: 'FRUEHSTUECK', von: '08:45', bis: '09:30' },
  { type: 'MITTAGESSEN', von: '12:00', bis: '12:45' },
  { type: 'MITTAGESSEN', von: '12:45', bis: '13:30' },
  { type: 'ABENDESSEN', von: '17:30', bis: '18:15' },
  { type: 'ABENDESSEN', von: '18:15', bis: '19:00' },
]

/** Essensort und Schicht (erste oder zweite) je Gliederung. Nortorf fehlt noch beim Abendessen, Preetz hat keinen Ort. */
const plan: Record<string, { ort: string; schicht: number; ohne?: MahlzeitType }> = {
  [edv.landesverband]: { ort: 'Speisesaal', schicht: 0 },
  [edv.eckernfoerde]: { ort: 'Speisesaal', schicht: 0 },
  [edv.nortorf]: { ort: 'Unterstand', schicht: 1, ohne: 'ABENDESSEN' },
}

const weitere = ['Erdnuss', 'Haselnuss', 'Fisch', 'Ei', 'Erdnuss']

/** Nur wenn noch niemand so eine Angabe hat, eigene Änderungen bleiben stehen */
async function weitereUnvertraeglichkeiten(prisma: PrismaClient, veranstaltungId: string) {
  const anmeldungen = await prisma.anmeldung.findMany({
    where: {
      status: 'BESTAETIGT',
      accountId: null,
      unterveranstaltung: { veranstaltungId },
      person: { nahrungsmittelIntoleranzen: { isEmpty: false } },
    },
    orderBy: { id: 'asc' },
    select: { person: { select: { id: true, weitereIntoleranzen: true } } },
  })
  if (anmeldungen.some(({ person }) => person.weitereIntoleranzen.length > 0)) return
  for (const [i, { person }] of anmeldungen.slice(0, weitere.length).entries()) {
    await prisma.person.update({ where: { id: person.id }, data: { weitereIntoleranzen: [weitere[i]!] } })
  }
}

/** Essensorte, Schichten und einige weitere Unverträglichkeiten */
const createVerpflegung: Seeder = async (prisma: PrismaClient) => {
  const { id: veranstaltungId, _count } = await prisma.veranstaltung.findFirstOrThrow({
    where: { name: veranstaltungsname },
    select: { id: true, _count: { select: { essensorte: true } } },
  })
  await weitereUnvertraeglichkeiten(prisma, veranstaltungId)
  if (_count.essensorte > 0) return

  const orte = new Map<string, string>()
  for (const [position, ort] of [
    { name: 'Speisesaal', plaetze: 50, verantwortlich: 'Bente Lorenzen' },
    { name: 'Unterstand', plaetze: 40, verantwortlich: null },
  ].entries()) {
    const { id } = await prisma.essensort.create({ data: { ...ort, position, veranstaltungId } })
    orte.set(ort.name, id)
  }
  await prisma.essensschicht.createMany({ data: schichten.map((schicht) => ({ ...schicht, veranstaltungId })) })
  const angelegt = await prisma.essensschicht.findMany({ where: { veranstaltungId }, orderBy: { von: 'asc' } })

  const gruppen = await prisma.unterveranstaltung.findMany({
    where: { veranstaltungId },
    select: { id: true, gliederung: { select: { edv: true } } },
  })
  for (const { id, gliederung } of gruppen) {
    const eintrag = plan[gliederung.edv]
    if (eintrag === undefined) continue
    const arten = (['FRUEHSTUECK', 'MITTAGESSEN', 'ABENDESSEN'] as const).filter((type) => type !== eintrag.ohne)
    await prisma.unterveranstaltung.update({
      where: { id },
      data: {
        essensortId: orte.get(eintrag.ort),
        essenszuordnungen: {
          create: arten.map((type) => ({
            type,
            schichtId: angelegt.filter((schicht) => schicht.type === type)[eintrag.schicht]!.id,
          })),
        },
      },
    })
  }
}

export default createVerpflegung
