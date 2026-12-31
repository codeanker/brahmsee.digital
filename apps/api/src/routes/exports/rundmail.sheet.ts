import type { Context } from 'hono'
import z from 'zod'

import prisma from '../../prisma.js'
import { requireRundmail, zielVon } from '../../services/email/bereich.js'
import { ladeEmpfaenger } from '../../services/email/empfaenger.js'
import { auswahlSchema } from '../../services/email/inhaltSchema.js'
import { darfAuswaehlen } from '../../services/email/versand.js'
import { ladeMailVeranstaltung } from '../../services/email/werte.js'
import { hatRechtFuer } from '../../util/zugriff.js'
import { sendWorkbook } from './helpers/sendWorkbook.js'
import type { AuthorizeResults } from './middleware/authorize.js'

const mitTelefon = {
  id: true,
  person: {
    select: {
      firstname: true,
      lastname: true,
      telefon: true,
      notfallkontakte: { select: { firstname: true, lastname: true, telefon: true } },
    },
  },
  unterveranstaltung: { select: { gliederung: { select: { name: true } } } },
} as const

/** Wen eine Rundmail nicht erreicht: Personen ohne Adresse und fehlgeschlagene Zustellungen, mit Telefonnummern */
export async function rundmailNichtErreicht(ctx: Context<{ Variables: AuthorizeResults }>) {
  const { account, actor } = ctx.var
  const eingabe = z.string().uuid().safeParse(ctx.req.query('rundmail'))
  if (!eingabe.success) return ctx.text('Bad Request', 400)
  const zugriff = await requireRundmail(actor, 'emails.ansehen', eingabe.data).catch(() => null)
  if (zugriff === null) return ctx.text('Not Found', 404)
  // Die Liste enthält Telefonnummern und gehört genau zu dieser E-Mail, nicht zur Ausschreibung aus der Adresse
  if (!hatRechtFuer(actor, 'exporte.adressen', zielVon(zugriff))) return ctx.text('Forbidden', 403)

  const { id, veranstaltungId, gliederung, stand } = zugriff
  const rundmail = await prisma.rundmail.findUniqueOrThrow({
    where: { id },
    select: { auswahl: true, programmhinweis: true, empfaenger: { where: { stand: 'FEHLGESCHLAGEN' }, orderBy: { name: 'asc' } } },
  })
  const auswahl = auswahlSchema.parse(rundmail.auswahl)
  // Die Datei nennt genau die gewählten Personen. Wer nach der Verpflegung auswählt, braucht dafür das Recht.
  if (!darfAuswaehlen(actor, auswahl, zielVon(zugriff))) return ctx.text('Forbidden', 403)
  // Nach dem Versand zählt, wer im Bericht steht. Die Auswahl träfe inzwischen vielleicht andere.
  const { ohneAdresse } =
    stand === 'ENTWURF' || stand === 'GEPLANT'
      ? await ladeEmpfaenger(await ladeMailVeranstaltung(veranstaltungId), gliederung, auswahl, rundmail.programmhinweis)
      : { ohneAdresse: [] }

  const gruende = new Map([
    ...ohneAdresse.map(({ anmeldungId }) => [anmeldungId, { email: '', grund: 'Keine E-Mail-Adresse' }] as const),
    ...rundmail.empfaenger.flatMap(({ anmeldungIds, email, grund }) =>
      anmeldungIds.map((anmeldungId) => [anmeldungId, { email, grund: grund ?? '' }] as const)
    ),
  ])
  const anmeldungen = await prisma.anmeldung.findMany({
    where: { id: { in: [...gruende.keys()] } },
    orderBy: [{ person: { lastname: 'asc' } }, { person: { firstname: 'asc' } }],
    select: mitTelefon,
  })
  return sendWorkbook(ctx, account, 'Nicht-erreicht', [
    {
      name: 'Nicht erreicht',
      kopf: ['Nachname', 'Vorname', 'Gliederung', 'E-Mail', 'Grund', 'Telefon', 'Notfallkontakte'],
      breiten: [20, 20, 28, 30, 28, 20, 50],
      zeilen: [
        ...anmeldungen.map(({ id, person, unterveranstaltung }) => [
          person.lastname,
          person.firstname,
          unterveranstaltung.gliederung.name,
          gruende.get(id)!.email,
          gruende.get(id)!.grund,
          person.telefon,
          person.notfallkontakte.map((kontakt) => `${kontakt.firstname} ${kontakt.lastname}: ${kontakt.telefon}`).join(', '),
        ]),
        // Ansprechpersonen haben keine Anmeldung
        ...rundmail.empfaenger
          .filter(({ anmeldungIds }) => anmeldungIds.length === 0)
          .map(({ name, email, grund }) => [name, '', '', email, grund ?? '', '', '']),
      ],
    },
  ])
}
