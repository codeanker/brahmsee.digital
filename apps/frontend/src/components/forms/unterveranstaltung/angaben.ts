import type { RouterOutput } from '@codeanker/api'

type Quelle = Pick<
  RouterOutput['unterveranstaltung']['verwaltungGet'],
  | 'maxTeilnehmende'
  | 'teilnahmegebuehr'
  | 'meldebeginn'
  | 'meldeschluss'
  | 'beschreibung'
  | 'bedingungen'
  | 'anreise'
  | 'rueckreise'
  | 'kontaktName'
  | 'kontaktTelefon'
  | 'packliste'
>

/** Was die Gliederung an ihrer Ausschreibung selbst festlegt. Die Packliste steht mit einem Eintrag je Zeile da. */
export function toAngaben(quelle: Quelle) {
  return {
    maxTeilnehmende: quelle.maxTeilnehmende as number | undefined,
    teilnahmegebuehr: quelle.teilnahmegebuehr as number | null | undefined,
    meldebeginn: quelle.meldebeginn as Date | undefined,
    meldeschluss: quelle.meldeschluss as Date | undefined,
    beschreibung: quelle.beschreibung ?? '',
    bedingungen: quelle.bedingungen ?? '',
    anreise: quelle.anreise ?? '',
    rueckreise: quelle.rueckreise ?? '',
    kontaktName: quelle.kontaktName ?? '',
    kontaktTelefon: quelle.kontaktTelefon ?? '',
    packliste: quelle.packliste.join('\n'),
  }
}

export type Angaben = ReturnType<typeof toAngaben>

/** Erst nach der Prüfung des Formulars aufrufen, dann sind die Pflichtfelder gefüllt */
export function toAngabenData({ packliste, ...angaben }: Angaben) {
  const texte = {
    beschreibung: angaben.beschreibung ?? '',
    bedingungen: angaben.bedingungen ?? '',
    anreise: angaben.anreise ?? '',
    rueckreise: angaben.rueckreise ?? '',
    kontaktName: angaben.kontaktName ?? '',
    kontaktTelefon: angaben.kontaktTelefon ?? '',
  }
  return {
    ...texte,
    maxTeilnehmende: angaben.maxTeilnehmende!,
    teilnahmegebuehr: angaben.teilnahmegebuehr!,
    meldebeginn: angaben.meldebeginn!,
    meldeschluss: angaben.meldeschluss!,
    packliste: (packliste ?? '')
      .split('\n')
      .map((zeile) => zeile.trim())
      .filter(Boolean),
  }
}
