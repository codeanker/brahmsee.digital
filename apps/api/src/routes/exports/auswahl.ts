import { AnmeldungStatus, type Prisma } from '@prisma/client'
import { dayjs } from '@codeanker/helpers'
import { z } from 'zod'

/** Auswahl, die auf der Seite „Listen & Exporte“ für alle Dateien gilt */
export const auswahlSchema = z.object({
  status: z.nativeEnum(AnmeldungStatus).optional(),
  /** Alter bei Beginn der Veranstaltung */
  alter: z.enum(['UNTER_16', 'UNTER_18', 'AB_18']).optional(),
})

type Alter = z.infer<typeof auswahlSchema>['alter']

export function alterWhere(alter: Alter, beginn: Date): Prisma.AnmeldungWhereInput {
  const geborenVor = (jahre: number) => dayjs(beginn).subtract(jahre, 'year').toDate()
  switch (alter) {
    case 'UNTER_16':
      return { person: { birthday: { gt: geborenVor(16) } } }
    case 'UNTER_18':
      return { person: { birthday: { lte: geborenVor(16), gt: geborenVor(18) } } }
    case 'AB_18':
      return { person: { birthday: { lte: geborenVor(18) } } }
    default:
      return {}
  }
}

const namen: Record<string, string> = {
  teilnehmendenliste: 'Teilnehmendenliste',
  unterschriftenliste: 'Unterschriftenliste',
  verpflegung: 'Verpflegung',
  fehlende: 'Fehlende',
  belegungsplan: 'Belegungsplan',
  kuechenliste: 'Küchenliste',
  unvertraeglichkeiten: 'Unverträglichkeiten',
  'photos-group': 'Fotos, gruppiert',
  'photos-flat': 'Fotos für die Weiterverarbeitung',
  rechnungsimport: 'Rechnungsimport',
  rundmail: 'Liste zur E-Mail',
  finanzplan: 'Finanzplan',
  buchungen: 'Buchungen und Kassenbuch',
  abrechnungslauf: 'Abrechnungslauf',
  namenslisten: 'Namenslisten zum Abrechnungslauf',
}

/** Name der Datei im Protokoll, `mode` unterscheidet die beiden Foto-Archive */
export function exportName(path: string, mode?: string): string | undefined {
  const datei = path.split('/').at(-1) ?? ''
  return namen[datei === 'photos' ? `${datei}-${mode}` : datei]
}
