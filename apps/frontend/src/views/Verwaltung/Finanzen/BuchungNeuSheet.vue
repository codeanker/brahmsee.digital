<script setup lang="ts">
import { formatCent } from '@codeanker/helpers'
import { computed, ref } from 'vue'

import { apiClient } from '@/api'
import type { Zahlweg } from '@codeanker/api'
import BasicInput from '@/components/BasicInputs/BasicInput.vue'
import FormSheet from '@/components/UIComponents/FormSheet.vue'
import Umschalter from '@/components/UIComponents/Umschalter.vue'
import { useSpeichern } from '@/composables/useSpeichern'
import { ladeBelegHoch } from '@/helpers/handleUpload'
import AuslagePerson from './AuslagePerson.vue'
import BelegAblage from '@/components/Belege/BelegAblage.vue'
import { alsEingabe, leereBuchung } from './buchungForm'
import BuchungFelder from './BuchungFelder.vue'
import { useFinanzen, useFinanzrechte } from './useFinanzen'

/** Trägt eine Ausgabe oder Einnahme ein, auf Wunsch gleich mit Beleg */
const { zahlweg = 'BANK' } = defineProps<{ zahlweg?: Zahlweg }>()
const emit = defineEmits<{ close: [] }>()

const { veranstaltungId } = useFinanzrechte()
const { data: finanzen } = useFinanzen('get', { nebenbei: true })

const form = ref(leereBuchung({ zahlweg }))
const richtung = ref<'AUSGABE' | 'EINNAHME'>('AUSGABE')
const gegenueber = ref('')
const personId = ref<string>()
const datei = ref<File>()
const einnahme = computed(() => richtung.value === 'EINNAHME')
const ausgelegt = computed(() => form.value.zahlweg === 'AUSGELEGT' && !einnahme.value)

function waehleRichtung(neu: typeof richtung.value) {
  richtung.value = neu
  if (neu === 'EINNAHME' && form.value.zahlweg === 'AUSGELEGT') form.value.zahlweg = 'BANK'
}

/** Bleibt nach einem Fehler stehen, damit ein zweiter Versuch die Datei nicht noch einmal ablegt */
let abgelegt: { datei: File; id: string } | undefined
async function legeAb(neu: File) {
  if (abgelegt?.datei !== neu) {
    const dateiId = await ladeBelegHoch(neu)
    const { id } = await apiClient.finanzen.belegCreate.mutate({ dateiId, betrag: form.value.betrag, veranstaltungId: veranstaltungId.value })
    abgelegt = { datei: neu, id }
  }
  return abgelegt.id
}
const { mutate: speichern, isPending } = useSpeichern(
  async () => {
    const belegId = datei.value && (await legeAb(datei.value))
    return apiClient.finanzen.buchungCreate.mutate({
      ...alsEingabe(form.value),
      veranstaltungId: veranstaltungId.value!,
      richtung: richtung.value,
      gegenueber: gegenueber.value,
      personId: ausgelegt.value ? personId.value : undefined,
      belegId,
    })
  },
  { laedt: [['finanzen']], erfolg: 'Buchung eingetragen', fehler: 'Die Buchung konnte nicht eingetragen werden.', danach: () => emit('close') }
)
</script>

<template>
  <FormSheet
    :title="zahlweg === 'KASSE' ? 'Buchung eintragen' : 'Beleg erfassen'"
    description="Der Betrag zählt sofort im Ist des Postens."
    action="Buchen"
    :saving="isPending"
    @submit="speichern()"
    @close="emit('close')"
  >
    <Umschalter
      :model-value="richtung"
      class="self-start"
      label="Art der Buchung"
      :optionen="[
        { wert: 'AUSGABE', text: 'Ausgabe' },
        { wert: 'EINNAHME', text: 'Einnahme' },
      ]"
      @update:model-value="waehleRichtung"
    />
    <BuchungFelder
      v-model="form"
      :bereiche="finanzen?.bereiche ?? []"
      :einnahme="einnahme"
    />
    <AuslagePerson
      v-if="ausgelegt"
      v-model="personId"
      :text="`bekommt ${formatCent(form.betrag ?? 0)} zurück`"
    />
    <BasicInput
      v-else
      v-model="gegenueber"
      :label="einnahme ? 'Von wem?' : 'An wen?'"
      placeholder="z.B. Baumarkt"
      :maxlength="200"
    />
    <BelegAblage
      :titel="datei?.name ?? 'Foto oder PDF'"
      :text="datei ? 'Wird beim Buchen hochgeladen' : 'Lässt sich auch später zuordnen'"
      :knopf="datei ? 'Andere Datei' : 'Datei wählen'"
      :disabled="isPending"
      @dateien="([neu]) => (datei = neu)"
    />
  </FormSheet>
</template>
