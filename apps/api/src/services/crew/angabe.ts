import type { CustomFieldType } from '@prisma/client'

/** Text einer Antwort für Tabellen und Listen. Leere Antworten ergeben einen leeren Text. */
export function antwortText(type: CustomFieldType, value: unknown): string {
  if (Array.isArray(value)) return value.join(', ')
  if (typeof value !== 'string' && typeof value !== 'number' && typeof value !== 'boolean') return ''
  const text = String(value)
  if (type === 'BASIC_DATE') return text.split('-').reverse().join('.')
  if (type === 'BASIC_SWITCH' || type === 'BASIC_CHECKBOX') return text === 'true' ? 'Ja' : 'Nein'
  return text
}
