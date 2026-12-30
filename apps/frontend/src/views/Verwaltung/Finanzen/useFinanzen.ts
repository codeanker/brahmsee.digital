import { useQuery, type UseQueryReturnType } from '@tanstack/vue-query'
import { computed } from 'vue'

import { apiClient } from '@/api'
import { useAktiveVeranstaltung } from '@/composables/useAktiveVeranstaltung'
import type { RouterOutput, Zahlweg } from '@codeanker/api'
import { formatCent } from '@codeanker/helpers'

export type Finanzen = RouterOutput['finanzen']['get']
export type Bereich = Finanzen['bereiche'][number]
export type Posten = Bereich['posten'][number]
export type Buchung = RouterOutput['finanzen']['buchungen'][number]
export type Kasse = RouterOutput['finanzen']['kasse']
export type Kiosk = RouterOutput['finanzen']['kiosk']
export type Reisekosten = RouterOutput['reisekosten']['list']
export type Freigaben = RouterOutput['reisekosten']['freigaben']
export type Laeufe = RouterOutput['abrechnung']['list']
export type Lauf = RouterOutput['abrechnung']['get']

export const zahlwegNamen: Record<Zahlweg, string> = { BANK: 'Bank', KASSE: 'Kasse', AUSGELEGT: 'Ausgelegt' }
export const zahlwegOptionen = Object.entries(zahlwegNamen).map(([value, label]) => ({ value, label }))

/** Ganze Euro in einer Tabelle, ohne Betrag steht ein Strich */
export const ganz = (cent: number, vorzeichen = false) => (cent === 0 ? '–' : formatCent(cent, { ganz: true, vorzeichen }))
export const genau = (cent: number) => (cent === 0 ? '–' : formatCent(cent))
/** Unter einem halben Euro steht in der Tabelle „0 €“, das ist weder gut noch schlecht */
export const farbe = (cent: number) => {
  if (Math.abs(cent) < 50) return 'text-slate-600 dark:text-gray-400'
  return cent < 0 ? 'text-red-700 dark:text-red-400' : 'text-primary-700 dark:text-primary-400'
}

const listen = {
  get: (veranstaltungId: string) => apiClient.finanzen.get.query({ veranstaltungId }),
  buchungen: (veranstaltungId: string) => apiClient.finanzen.buchungen.query({ veranstaltungId }),
  eingang: (veranstaltungId: string) => apiClient.finanzen.eingang.query({ veranstaltungId }),
  kasse: (veranstaltungId: string) => apiClient.finanzen.kasse.query({ veranstaltungId }),
  kiosk: (veranstaltungId: string) => apiClient.finanzen.kiosk.query({ veranstaltungId }),
  personen: (veranstaltungId: string) => apiClient.finanzen.personen.query({ veranstaltungId }),
  auszahlung: (veranstaltungId: string) => apiClient.finanzen.auszahlung.query({ veranstaltungId }),
}
type Listen = typeof listen
type Ergebnis = { [K in keyof Listen]: Awaited<ReturnType<Listen[K]>> }
/** Einige Listen braucht nur, wer auch damit arbeiten darf */
const rechte = { kiosk: 'kiosk.ansehen', personen: 'finanzen.bearbeiten', auszahlung: 'finanzen.freigeben' } as const

/** Lädt einen Teil der Finanzen der geöffneten Veranstaltung. Jede Buchung lädt alles unter `finanzen` neu. */
export function useFinanzen<K extends keyof Listen>(teil: K, { nebenbei = false } = {}) {
  const { veranstaltungId, darfHier } = useAktiveVeranstaltung()
  return useQuery<Ergebnis[K]>({
    queryKey: ['finanzen', teil, veranstaltungId],
    queryFn: () => listen[teil](veranstaltungId.value!) as Promise<Ergebnis[K]>,
    enabled: computed(
      () => !!veranstaltungId.value && darfHier(teil in rechte ? rechte[teil as keyof typeof rechte] : 'finanzen.ansehen')
    ),
    meta: nebenbei ? {} : { seite: true },
  }) as UseQueryReturnType<Ergebnis[K], Error>
}

/** Freigaben und Abrechnungen der Crew. Sie hängen an den Buchungen und laden mit ihnen neu. */
export function useReisekosten() {
  const { veranstaltungId, darfHier } = useAktiveVeranstaltung()
  const enabled = computed(() => !!veranstaltungId.value && darfHier('finanzen.ansehen'))
  const abrechnungen = useQuery({
    queryKey: ['finanzen', 'reisekosten', veranstaltungId],
    queryFn: () => apiClient.reisekosten.list.query({ veranstaltungId: veranstaltungId.value! }),
    enabled,
    meta: { seite: true },
  })
  const freigaben = useQuery({
    queryKey: ['finanzen', 'freigaben', veranstaltungId],
    queryFn: () => apiClient.reisekosten.freigaben.query({ veranstaltungId: veranstaltungId.value! }),
    enabled,
    meta: { seite: true },
  })
  return { abrechnungen, freigaben }
}

export function useFinanzrechte() {
  const { veranstaltungId, veranstaltung, darfHier } = useAktiveVeranstaltung()
  return {
    veranstaltungId,
    veranstaltung,
    darfHier,
    bearbeitbar: computed(() => darfHier('finanzen.bearbeiten')),
    freigebbar: computed(() => darfHier('finanzen.freigeben')),
  }
}

/** Alle Posten nach Bereich als Auswahl */
export const postenOptionen = (bereiche: Bereich[] = []) =>
  bereiche.flatMap(({ name, posten }) => posten.map((eintrag) => ({ value: eintrag.id, label: eintrag.name, description: name })))
