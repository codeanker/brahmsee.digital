import { bereiche, stufeVon, type Stufe } from '@codeanker/api'

/** In den Namen der Bereiche steht schon „und“ */
const verbinde = (liste: string[], wort: string) =>
  liste.length < 2 ? liste.join('') : `${liste.slice(0, -1).join(', ')} ${wort} ${liste.at(-1)}`

/** Was man mit den Rechten kann und was nicht, in wenigen Zeilen */
export function rechteText(rechte: readonly string[]) {
  const mit = (stufe: Stufe) => bereiche.filter(({ key }) => stufeVon(rechte, key) === stufe).map(({ label }) => label)
  const einzelrechte = bereiche.flatMap(({ key, einzelrechte: liste = [] }) =>
    liste.filter((recht) => rechte.includes(`${key}.${recht.key}`)).map(({ label }) => label)
  )
  const hat = (recht: string) => rechte.includes(recht)
  // Dieselbe Regel wie auf dem Server: Wer Gesundheitsangaben sieht, sieht auch Adressen
  const gesundheit = hat('gesundheit.ansehen')
  const kontakt = gesundheit || hat('anmeldungen.bearbeiten') || hat('exporte.adressen')
  const fehlt = [
    ...(hat('anmeldungen.ansehen') ? [] : ['Anmeldungen']),
    ...(kontakt ? [] : ['Adressen']),
    ...(gesundheit ? [] : ['Telefonnummern', 'Gesundheitsangaben']),
  ]

  const zeile = (erlaubt: boolean, liste: string[], text: string) => (liste.length > 0 ? [{ erlaubt, text }] : [])
  const bearbeiten = mit('bearbeiten')
  const ansehen = mit('ansehen')
  return [
    ...zeile(true, bearbeiten, `${verbinde(bearbeiten, 'sowie')} bearbeiten`),
    ...zeile(true, ansehen, `${verbinde(ansehen, 'sowie')} ansehen`),
    ...zeile(true, einzelrechte, `Zusätzlich: ${einzelrechte.join(', ')}`),
    ...zeile(false, fehlt, `Keine ${verbinde(fehlt, 'oder')}`),
  ]
}
