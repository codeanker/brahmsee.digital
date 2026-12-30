<script setup lang="ts">
import { ref } from 'vue'

import { apiClient } from '@/api'
import BasicDatepicker from '@/components/BasicInputs/BasicDatepicker.vue'
import BasicInput from '@/components/BasicInputs/BasicInput.vue'
import GeldFeld from '@/components/BasicInputs/GeldFeld.vue'
import FormSheet from '@/components/UIComponents/FormSheet.vue'
import { useSpeichern } from '@/composables/useSpeichern'
import { alsTag } from '@/helpers/rollenzeitraum'
import type { Kasse } from './useFinanzen'

/** Anfangsbestand und wer sich um die Barkasse kümmert */
const { veranstaltungId, kasse } = defineProps<{ veranstaltungId: string; kasse: Kasse }>()
const emit = defineEmits<{ close: [] }>()

const gebucht = kasse.zeilen.length > 0
const form = ref({
  anfang: kasse.anfang as number | null,
  anfangAm: kasse.anfangAm ?? kasse.veranstaltung.aufbauBeginn ?? kasse.veranstaltung.beginn,
  verantwortlich: kasse.verantwortlich ?? '',
})
const { mutate: speichern, isPending } = useSpeichern(
  () =>
    apiClient.finanzen.kassePatch.mutate({
      veranstaltungId,
      anfang: form.value.anfang ?? 0,
      anfangAm: alsTag(form.value.anfangAm),
      verantwortlich: form.value.verantwortlich,
    }),
  { laedt: [['finanzen']], erfolg: 'Kasse gespeichert', fehler: 'Die Kasse konnte nicht gespeichert werden.', danach: () => emit('close') }
)
</script>

<template>
  <FormSheet
    title="Kasse einrichten"
    :saving="isPending"
    @submit="speichern()"
    @close="emit('close')"
  >
    <div class="grid grid-cols-2 gap-3.5">
      <GeldFeld
        v-model="form.anfang"
        label="Anfangsbestand"
        :disabled="gebucht"
      />
      <BasicDatepicker
        v-model="form.anfangAm"
        label="In der Kasse seit"
        text-input
        :enable-time-picker="false"
      />
    </div>
    <p
      v-if="gebucht"
      class="-mt-3 mb-0 text-sm text-slate-600 dark:text-gray-400"
    >
      Der Anfangsbestand steht fest, weil schon gebucht ist.
    </p>
    <BasicInput
      v-model="form.verantwortlich"
      label="Verantwortlich"
      placeholder="Vorname Nachname"
      :maxlength="100"
    />
  </FormSheet>
</template>
