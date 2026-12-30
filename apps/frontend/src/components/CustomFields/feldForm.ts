import type { CustomFieldPosition, CustomFieldType, RouterInput, RouterOutput } from '@codeanker/api'

export type Feld = RouterOutput['customFields']['list'][number]
export type FeldEntity = 'veranstaltung' | 'unterveranstaltung'

const mitOptionen: CustomFieldType[] = ['BASIC_RADIO', 'BASIC_SELECT', 'BASIC_DROPDOWN']
export const hatOptionen = (type: CustomFieldType) => mitOptionen.includes(type)

export type FeldForm = {
  name: string
  description: string
  type: CustomFieldType
  required: boolean
  options: { id: string; text: string }[]
  formular: boolean
  verwaltung: boolean
}

export const neueOption = (text = '') => ({ id: crypto.randomUUID(), text })

type Quelle = Partial<Pick<Feld, 'name' | 'description' | 'type' | 'required' | 'options' | 'positions'>>

/** Ein neues Feld steht überall, bis jemand es anders einstellt */
export function toFeldForm(feld: Quelle = {}): FeldForm {
  const positions: CustomFieldPosition[] = feld.positions ?? ['PUBLIC_ANMELDUNG', 'INTERN_ANMELDUNG']
  return {
    name: feld.name ?? '',
    description: feld.description ?? '',
    type: feld.type ?? 'BASIC_INPUT',
    required: feld.required ?? false,
    options: (feld.options ?? []).map(neueOption),
    formular: positions.includes('PUBLIC_ANMELDUNG'),
    verwaltung: positions.includes('INTERN_ANMELDUNG'),
  }
}

export function toFeldData(form: FeldForm): RouterInput['customFields']['update']['data'] {
  return {
    name: form.name.trim(),
    description: form.description.trim() || null,
    type: form.type,
    required: form.required,
    options: hatOptionen(form.type) ? form.options.map(({ text }) => text.trim()).filter(Boolean) : [],
    positions: [
      ...(form.formular ? (['PUBLIC_ANMELDUNG'] as const) : []),
      ...(form.verwaltung ? (['INTERN_ANMELDUNG'] as const) : []),
    ],
  }
}
