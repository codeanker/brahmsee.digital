<script setup lang="ts">
import { reactive, ref } from 'vue'

import { apiClient } from '@/api'
import BasicInput from '@/components/BasicInputs/BasicInput.vue'
import FormDialog from '@/components/UIComponents/FormDialog.vue'
import { useSpeichern } from '@/composables/useSpeichern'
import { mehrzahl } from '@/helpers/mehrzahl'
import { belegt, type Unterkunft } from './rechnen'

/** Ohne Unterkunft wird eine neue angelegt */
const { veranstaltungId, unterkunft } = defineProps<{ veranstaltungId: string; unterkunft?: Unterkunft }>()
const emit = defineEmits<{ close: [] }>()

const form = reactive({ name: unterkunft?.name ?? '', zusatz: unterkunft?.zusatz ?? '' })
const entfernen = ref<string[]>([])

const { mutate: speichern, isPending } = useSpeichern(
  async () => {
    const data = { name: form.name, zusatz: form.zusatz || null }
    if (!unterkunft) return apiClient.unterbringung.unterkunftCreate.mutate({ veranstaltungId, data })
    if (entfernen.value.length > 0) {
      await apiClient.unterbringung.raeumeRemove.mutate({ unterkunftId: unterkunft.id, ids: entfernen.value })
    }
    return apiClient.unterbringung.unterkunftPatch.mutate({ id: unterkunft.id, data })
  },
  {
    laedt: [['unterbringung']],
    erfolg: unterkunft ? 'Änderungen gespeichert' : 'Ort angelegt',
    fehler: 'Der Ort konnte nicht gespeichert werden.',
    danach: () => emit('close'),
  }
)
</script>

<template>
  <FormDialog
    :title="unterkunft ? `${unterkunft.name} bearbeiten` : 'Ort anlegen'"
    description="Ein Haus oder ein Zeltplatz mit mehreren Zimmern, Hütten oder Zelten"
    :saving="isPending"
    :action="entfernen.length > 0 ? `Speichern und ${mehrzahl(entfernen.length, 'Raum', 'Räume')} entfernen` : 'Speichern'"
    @submit="speichern()"
    @close="emit('close')"
  >
    <BasicInput
      v-model="form.name"
      label="Name"
      placeholder="z.B. Haus am See oder Zeltplatz 1"
      :maxlength="100"
      required
    />
    <BasicInput
      v-model="form.zusatz"
      label="Zweiter Name"
      placeholder="z.B. ein früherer Name des Hauses"
      :maxlength="100"
    />
    <fieldset v-if="unterkunft && unterkunft.raeume.length > 0">
      <legend class="mb-1.5 font-medium">Räume entfernen</legend>
      <p class="mb-2 text-slate-600 dark:text-gray-400">
        Wer dort eingeteilt ist, muss danach neu verteilt werden. Zelte bleiben für die Veranstaltung eingeplant.
      </p>
      <label
        v-for="raum in unterkunft.raeume"
        :key="raum.id"
        class="flex cursor-pointer items-center gap-3 border-t border-gray-200 py-2.5 dark:border-gray-700"
      >
        <input
          v-model="entfernen"
          type="checkbox"
          :value="raum.id"
        />
        <span class="grow">{{ raum.name }}</span>
        <span class="text-slate-600 dark:text-gray-400">{{ belegt(raum) }} von {{ raum.plaetze }} belegt</span>
      </label>
    </fieldset>
  </FormDialog>
</template>
