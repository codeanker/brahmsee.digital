import { dayjs } from '@codeanker/helpers'

/** Alter in ganzen Jahren, wahlweise an einem anderen Tag als heute */
export function formatAge(birthday: Date | null | undefined, at?: Date): string {
  if (!birthday) return 'Unbekannt'
  const years = dayjs(at).diff(birthday, 'year')
  return years === 1 ? '1 Jahr' : `${years} Jahre`
}
