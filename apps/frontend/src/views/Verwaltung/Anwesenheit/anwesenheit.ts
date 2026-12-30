import type { RouterOutput } from '@codeanker/api'
import { dayjs } from '@codeanker/helpers'

export type Person = RouterOutput['anwesenheit']['list'][number]
export type Stand = 'alle' | 'fehlt' | 'da'

export interface Gruppe {
  id: string
  name: string
  personen: Person[]
  da: number
}

/** Personen je Gliederung, nach Namen sortiert, die Crew am Ende */
export function gruppieren(personen: Person[]): Gruppe[] {
  const gruppen = new Map<string, Gruppe>()
  for (const person of personen) {
    const { id, name } = person.gruppe
    const gruppe = gruppen.get(id) ?? { id, name, personen: [], da: 0 }
    gruppe.personen.push(person)
    if (person.daSeit) gruppe.da++
    gruppen.set(id, gruppe)
  }
  return [...gruppen.values()].sort(
    (a, b) => Number(a.id === 'CREW') - Number(b.id === 'CREW') || a.name.localeCompare(b.name, 'de')
  )
}

export const vollerName = ({ person }: Person) => `${person.firstname} ${person.lastname}`

/** „18 Uhr“ oder „18:30 Uhr“ */
export function uhrzeit(zeit: string): string {
  const [stunde, minute] = zeit.split(':')
  return minute === '00' ? `${Number(stunde)} Uhr` : `${Number(stunde)}:${minute} Uhr`
}

/** „16:48“, an einem anderen als dem angezeigten Tag „14. Mai, 16:48“ */
export function daSeitText(daSeit: Date, tag: dayjs.Dayjs): string {
  return dayjs(daSeit).format(dayjs(daSeit).isSame(tag, 'day') ? 'HH:mm' : 'D. MMMM, HH:mm')
}
