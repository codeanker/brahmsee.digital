import type { OeffentlicheAusschreibung } from '@/composables/useOeffentlicheAusschreibung'
import type { Punkt } from '@/components/ProgrammListe.vue'
import { dayjs } from '@codeanker/helpers'

/** Alles, was die Marketingseite zeigt. Die Vorschau in der Verwaltung füllt es mit dem Entwurf. */
export type Marketing = Pick<
  OeffentlicheAusschreibung,
  'id' | 'kontaktName' | 'kontaktTelefon' | 'meldebeginn' | 'meldeschluss' | 'freiePlaetze' | 'teilnahmegebuehr' | 'faqs' | 'gestaltung' | 'gruende'
> & {
  gliederung: { name: string }
  veranstaltung: Pick<OeffentlicheAusschreibung['veranstaltung'], 'beginn' | 'ende' | 'ort' | 'zielgruppe' | '_count'>
  landingSettings:
    | Omit<
        NonNullable<OeffentlicheAusschreibung['landingSettings']>,
        'heroImages' | 'miscellaneousItems' | keyof OeffentlicheAusschreibung['gestaltung']
      >
    | null
  heroImages: { url: string; name?: string | null }[]
  /** Ohne Punkte entfällt der Abschnitt. `publicReadToken` gehört zur Seite zum Drucken. */
  programm?: { titel?: string | null; punkte: Punkt[]; publicReadToken: string }
}

/** Warum sich gerade niemand anmelden kann, sonst nichts */
export function anmeldungGesperrt({
  meldebeginn,
  meldeschluss,
  freiePlaetze,
}: Pick<Marketing, 'meldebeginn' | 'meldeschluss' | 'freiePlaetze'>) {
  if (dayjs().isBefore(meldebeginn)) return `Die Anmeldung beginnt am ${dayjs(meldebeginn).format('D. MMMM YYYY')}.`
  if (dayjs().isAfter(meldeschluss)) return `Der Meldeschluss war am ${dayjs(meldeschluss).format('D. MMMM YYYY')}.`
  if (freiePlaetze === 0) return 'Alle Plätze sind vergeben.'
  return undefined
}

export function plaetzeText(freiePlaetze: number) {
  if (freiePlaetze === 0) return 'Alle Plätze sind vergeben'
  return freiePlaetze === 1 ? 'Noch 1 Platz frei' : `Noch ${freiePlaetze} Plätze frei`
}
