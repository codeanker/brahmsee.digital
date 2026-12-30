import { MahlzeitType } from '@prisma/client'

import prisma from '../../prisma.js'
import { schichtAm } from '../verpflegung/zaehlen.js'

type Raum = { id: string; name: string; unterkunft: { name: string } }

/** Wo die Gliederung untergebracht ist und welcher Raum davon für die Person feststeht */
export async function ladeUnterkunft(unterveranstaltungId: string, raum: Raum | null) {
  const belegungen = await prisma.belegung.findMany({
    where: { unterveranstaltungId },
    orderBy: [{ schlafraum: { unterkunft: { position: 'asc' } } }, { schlafraum: { position: 'asc' } }, { id: 'asc' }],
    select: { schlafraum: { select: { id: true, name: true, unterkunft: { select: { name: true } } } } },
  })
  return {
    raumId: raum?.id ?? null,
    raeume: belegungen.map(({ schlafraum: { id, name, unterkunft } }) => ({ id, name, unterkunft: unterkunft.name })),
  }
}

/** Essensort und Schichten der Gliederung an einem gewöhnlichen Tag */
export async function ladeEssenszeiten(unterveranstaltungId: string) {
  const { essensort, essenszuordnungen, veranstaltung } = await prisma.unterveranstaltung.findUniqueOrThrow({
    where: { id: unterveranstaltungId },
    select: {
      essensort: { select: { name: true } },
      essenszuordnungen: { select: { type: true, datum: true, schichtId: true } },
      veranstaltung: {
        select: { mahlzeiten: { select: { type: true } }, essensschichten: { select: { id: true, von: true, bis: true } } },
      },
    },
  })
  return {
    ort: essensort?.name ?? null,
    zeiten: Object.values(MahlzeitType)
      .filter((type) => veranstaltung.mahlzeiten.some((mahlzeit) => mahlzeit.type === type))
      .map((type) => {
        const schichtId = schichtAm(essenszuordnungen, type, null)
        const schicht = veranstaltung.essensschichten.find(({ id }) => id === schichtId)
        return { type, zeit: schicht ? `${schicht.von} bis ${schicht.bis}` : null }
      }),
  }
}
