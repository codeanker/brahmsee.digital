import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import { useAktiveVeranstaltung } from './useAktiveVeranstaltung'

/** Öffnet eine neue E-Mail an ausgewählte Anmeldungen. Eine Gliederung schreibt dabei unter ihrem eigenen Namen. */
export function useNachrichtSenden() {
  const route = useRoute()
  const router = useRouter()
  const { veranstaltungId, verwaltend, darfHier } = useAktiveVeranstaltung()

  const darfSchreiben = computed(() => veranstaltungId.value !== undefined && darfHier('emails.bearbeiten'))
  const nachrichtSenden = (anmeldungIds: string[]) =>
    router.push({
      ...(verwaltend.value
        ? { name: 'E-Mail schreiben', params: { veranstaltungId: veranstaltungId.value } }
        : { name: 'Ausschreibung E-Mail schreiben', params: { unterveranstaltungId: route.params.unterveranstaltungId } }),
      // Nicht in der Adresse, viele IDs wären dafür zu lang
      state: { anmeldungIds: [...anmeldungIds] },
    })
  return { darfSchreiben, nachrichtSenden }
}
