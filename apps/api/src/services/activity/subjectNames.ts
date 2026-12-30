import prisma from '../../prisma.js'

type Subject = { subjectType: string; subjectId: string | null }
type Named = { name: string; veranstaltungId?: string }

const fullName = ({ firstname, lastname }: { firstname: string; lastname: string }) => `${firstname} ${lastname}`

/**
 * Lesbare Namen zu den betroffenen Datensätzen, je Typ mit einer Abfrage. Gelöschte Datensätze fehlen im Ergebnis.
 */
export async function getSubjectNames(subjects: Subject[]): Promise<Map<string, Named>> {
  const where = (type: string) => ({
    id: { in: subjects.flatMap((s) => (s.subjectType === type && s.subjectId !== null ? [s.subjectId] : [])) },
  })
  const person = { select: { firstname: true, lastname: true } } as const

  const [accounts, anmeldungen, gliederungen, orte, personen, unterveranstaltungen, veranstaltungen, rollen] =
    await Promise.all([
      prisma.account.findMany({ where: where('account'), select: { id: true, person } }),
      prisma.anmeldung.findMany({
        where: where('anmeldung'),
        select: { id: true, person, unterveranstaltung: { select: { veranstaltungId: true } } },
      }),
      prisma.gliederung.findMany({ where: where('gliederung'), select: { id: true, name: true } }),
      prisma.ort.findMany({ where: where('ort'), select: { id: true, name: true } }),
      prisma.person.findMany({ where: where('person'), select: { id: true, firstname: true, lastname: true } }),
      prisma.unterveranstaltung.findMany({
        where: where('unterveranstaltung'),
        select: { id: true, gliederung: { select: { name: true } } },
      }),
      prisma.veranstaltung.findMany({ where: where('veranstaltung'), select: { id: true, name: true } }),
      prisma.rolle.findMany({ where: where('rolle'), select: { id: true, name: true } }),
    ])

  return new Map<string, Named>([
    ...accounts.map((a) => [a.id, { name: fullName(a.person) }] as const),
    ...anmeldungen.map(
      (a) => [a.id, { name: fullName(a.person), veranstaltungId: a.unterveranstaltung.veranstaltungId }] as const
    ),
    ...[...gliederungen, ...orte, ...veranstaltungen, ...rollen].map(({ id, name }) => [id, { name }] as const),
    ...personen.map((p) => [p.id, { name: fullName(p) }] as const),
    ...unterveranstaltungen.map((u) => [u.id, { name: u.gliederung.name }] as const),
  ])
}
