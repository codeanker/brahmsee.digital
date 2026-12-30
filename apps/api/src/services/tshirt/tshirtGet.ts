import z from 'zod'

import prisma from '../../prisma.js'
import { defineProtectedQueryProcedure } from '../../types/defineProcedure.js'
import { requireVeranstaltung } from '../../util/zugriff.js'
import { getFileUrl } from '../file/helpers/getFileUrl.js'
import { ladeTshirts } from './laden.js'

const inputSchema = z.strictObject({ veranstaltungId: z.string().uuid() })

/** Bestellung, Ausgabe und Bestand. Alle Reiter rechnen mit denselben Daten. */
export const tshirtGetProcedure = defineProtectedQueryProcedure({
  key: 'get',
  recht: 'tshirts.ansehen',
  inputSchema,
  async handler({ ctx, input: { veranstaltungId } }) {
    requireVeranstaltung(ctx, 'tshirts.ansehen', veranstaltungId)
    return ladeTshirts(veranstaltungId)
  },
})

const kindergroessen = ['98/104', '110/116', '122/128', '134/140', '146/152', '158/164']
const erwachsene = ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL']

/** Angebot und Preise für die Einstellungen. Solange es keins gibt, steht hier der Vorschlag. */
export const tshirtEinstellungenGetProcedure = defineProtectedQueryProcedure({
  key: 'einstellungen',
  recht: 'einstellungen.ansehen',
  inputSchema,
  async handler({ ctx, input: { veranstaltungId } }) {
    requireVeranstaltung(ctx, 'einstellungen.ansehen', veranstaltungId)
    const { name, tshirts } = await prisma.veranstaltung.findUniqueOrThrow({
      where: { id: veranstaltungId },
      select: {
        name: true,
        tshirts: {
          include: {
            motiv: true,
            groessen: {
              orderBy: [{ position: 'asc' }, { id: 'asc' }],
              include: { _count: { select: { anmeldungen: true, posten: true } } },
            },
          },
        },
      },
    })
    return {
      aktiv: tshirts?.aktiv ?? false,
      bezeichnung: tshirts?.bezeichnung ?? `T-Shirt ${name}`,
      bestellschluss: tshirts?.bestellschluss ?? null,
      text: tshirts?.text ?? '',
      preisVorbestellt: tshirts?.preisVorbestellt ?? 0,
      preisVorOrt: tshirts?.preisVorOrt ?? 0,
      crewKostenlos: tshirts?.crewKostenlos ?? true,
      imBeitragEnthalten: tshirts?.imBeitragEnthalten ?? false,
      motivId: tshirts?.motivId ?? null,
      motivUrl: tshirts?.motiv?.uploaded ? await getFileUrl(tshirts.motiv) : null,
      groessen: tshirts
        ? tshirts.groessen.map(({ id, name, kinder, aktiv, _count }) => ({
            id,
            name,
            kinder,
            aktiv,
            benutzt: _count.anmeldungen + _count.posten > 0,
          }))
        : [...kindergroessen, ...erwachsene].map((name) => ({
            id: undefined,
            name,
            kinder: kindergroessen.includes(name),
            aktiv: true,
            benutzt: false,
          })),
    }
  },
})
