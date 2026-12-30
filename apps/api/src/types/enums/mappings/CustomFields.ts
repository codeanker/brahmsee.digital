import { CustomFieldPosition, CustomFieldType, type CustomField } from '@prisma/client'

import { defineEnumMapping } from '../defineEnumMapping.js'

export { type CustomField }
export const CustomFieldTypeMapping = defineEnumMapping<CustomFieldType>({
  BASIC_INPUT: { human: 'Einzeiliger Text', description: 'z.B. für Vornamen oder Hobby' },
  BASIC_TEXT_AREA: { human: 'Mehrzeiliger Text', description: 'z.B. für Bemerkungen' },
  BASIC_EDITOR: { human: 'Text mit Formatierung', description: 'z.B. für längere Texte' },
  BASIC_INPUT_NUMBER: { human: 'Zahl', description: 'z.B. für Schuhgröße oder Telefonnummer' },
  BASIC_SWITCH: { human: 'Ja oder Nein (Schalter)', description: 'z.B. für einfache Ja-Nein-Fragen' },
  BASIC_CHECKBOX: { human: 'Ja oder Nein (Kästchen)', description: 'z.B. für einfache Ja-Nein-Fragen' },
  BASIC_RADIO: { human: 'Auswahl aus sichtbaren Optionen', description: 'z.B. für eine Auswahl aus mehreren Optionen' },
  BASIC_SELECT: { human: 'Auswahl aus einer Liste', description: 'z.B. für eine Auswahl aus mehreren Optionen' },
  BASIC_MULTI_SELECT: { human: 'Mehrfachauswahl', description: 'z.B. für Fahrzeuge oder Sprachen' },
  BASIC_DATE: { human: 'Datum', description: 'z.B. für das Ende einer Gültigkeit' },
  BASIC_DROPDOWN: { human: 'Auswahl aus einem Menü', description: 'z.B. für eine Auswahl aus mehreren Optionen' },
})

export { type CustomFieldType }

export const CustomFieldPositionMapping = defineEnumMapping<CustomFieldPosition>({
  PUBLIC_ANMELDUNG: { human: 'Öffentliche Anmeldung', description: 'Wird bei der Anmeldung abgefagt' },
  INTERN_ANMELDUNG: { human: 'Interne Anmeldung', description: 'Wird für Admins in der Verwaltung angezeigt' },
})

export { type CustomFieldPosition }
