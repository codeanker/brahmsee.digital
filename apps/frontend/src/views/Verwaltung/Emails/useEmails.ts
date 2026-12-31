import { refDebounced } from '@vueuse/core'
import { computed, type Ref } from 'vue'
import { keepPreviousData, useQuery } from '@tanstack/vue-query'
import { useRoute, type RouteLocationRaw } from 'vue-router'

import { apiClient } from '@/api'
import { useAktiveVeranstaltung } from '@/composables/useAktiveVeranstaltung'
import { errorMessage } from '@/composables/useVeranstaltungPatch'
import type { RouterOutput } from '@codeanker/api'

export type RundmailZeile = RouterOutput['email']['table']['data'][number]
type Seite = 'E-Mails' | 'E-Mail schreiben' | 'E-Mail prüfen' | 'E-Mail Bericht'

/** Der Landesverband schreibt aus der Veranstaltung, eine Gliederung aus ihrer Ausschreibung. Die Seiten sind dieselben. */
export function useBereich() {
  const route = useRoute()
  const { veranstaltung } = useAktiveVeranstaltung()
  const unterveranstaltungId = computed(() => (route.params.unterveranstaltungId as string | undefined) || undefined)
  const bereich = computed(() =>
    unterveranstaltungId.value
      ? { unterveranstaltungId: unterveranstaltungId.value }
      : { veranstaltungId: route.params.veranstaltungId as string }
  )
  const { data: optionen } = useQuery({
    queryKey: ['email', 'optionen', bereich],
    queryFn: () => apiClient.email.optionen.query({ bereich: bereich.value }),
    meta: { seite: true },
  })
  const adresse = (seite: Seite, rundmailId?: string): RouteLocationRaw & object => ({
    name: unterveranstaltungId.value ? `Ausschreibung ${seite}` : seite === 'E-Mails' ? 'E-Mails Gesendet' : seite,
    params: { ...bereich.value, ...(rundmailId && { rundmailId }) },
  })
  /** Entwürfe öffnen sich zum Schreiben, alles andere und Entwürfe anderer Absender zum Lesen */
  const oeffnet = ({ id, stand, gliederungId }: Pick<RundmailZeile, 'id' | 'stand' | 'gliederungId'>) => {
    const eigene = gliederungId === (optionen.value?.gliederung?.id ?? null)
    if (stand === 'ENTWURF' && eigene && optionen.value?.darf.schreiben) return adresse('E-Mail schreiben', id)
    if (stand === 'GEPLANT' && eigene && optionen.value?.darf.senden) return adresse('E-Mail prüfen', id)
    return adresse('E-Mail Bericht', id)
  }
  return { bereich, inGliederung: computed(() => unterveranstaltungId.value !== undefined), veranstaltung, optionen, adresse, oeffnet }
}

export const useRundmail = (id: Ref<string | undefined>) =>
  useQuery({
    queryKey: ['email', 'get', id],
    queryFn: () => apiClient.email.get.query({ id: id.value! }),
    enabled: computed(() => id.value !== undefined),
    meta: { seite: true },
  })

export const useVorlagen = () =>
  useQuery({ queryKey: ['email', 'vorlagen'], queryFn: () => apiClient.email.vorlagen.query(), meta: { seite: true } })

/** Baut die Vorschau auf dem Server, sobald beim Tippen eine Pause ist */
export function useMailVorschau<TInput, TOutput>(
  name: string,
  eingabe: Ref<TInput | undefined>,
  baue: (eingabe: TInput) => Promise<TOutput>
) {
  const ruhig = refDebounced(eingabe, 500)
  const { data, error } = useQuery({
    queryKey: ['mailvorschau', name, computed(() => JSON.stringify(ruhig.value))],
    queryFn: () => baue(ruhig.value!),
    enabled: computed(() => ruhig.value !== undefined),
    placeholderData: keepPreviousData,
    retry: false,
  })
  const fehler = computed(() => (error.value ? errorMessage(error.value, 'Die Vorschau konnte nicht geladen werden.') : undefined))
  return { vorschau: data, fehler }
}
