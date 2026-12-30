import type { Gender, UnterveranstaltungType } from '@prisma/client'

/** Name einer Ausschreibung in Listen. Die Crew steht zusammen, egal über welche Gliederung sie angemeldet ist. */
export const gruppenname = ({ type, gliederung }: { type: UnterveranstaltungType; gliederung: { name: string } }) =>
  type === 'CREW' ? 'CREW' : gliederung.name

/** Die Crew steht vorn, danach die Gliederungen nach Namen */
export const nachGruppe = (a: { type: UnterveranstaltungType; name: string }, b: { type: UnterveranstaltungType; name: string }) =>
  Number(b.type === 'CREW') - Number(a.type === 'CREW') || a.name.localeCompare(b.name, 'de', { numeric: true })

/** Zählt nach Geschlecht. Ohne Angabe zählt eine Person als divers. */
export const nachGeschlecht = (geschlechter: (Gender | null)[]) => ({
  weiblich: geschlechter.filter((g) => g === 'FEMALE').length,
  maennlich: geschlechter.filter((g) => g === 'MALE').length,
  divers: geschlechter.filter((g) => g !== 'FEMALE' && g !== 'MALE').length,
})
