<script setup lang="ts">
import { computed, ref } from 'vue'

import { apiClient } from '@/api'
import BasicInput from '@/components/BasicInputs/BasicInput.vue'
import BasicSelect from '@/components/BasicInputs/BasicSelect.vue'
import GeldFeld from '@/components/BasicInputs/GeldFeld.vue'
import Button from '@/components/UIComponents/Button.vue'
import FormSheet from '@/components/UIComponents/FormSheet.vue'
import { useSpeichern } from '@/composables/useSpeichern'
import type { Bereich, Posten } from './useFinanzen'

const { veranstaltungId, bereiche, posten, bereich } = defineProps<{
  veranstaltungId: string
  bereiche: Bereich[]
  bereich?: string
  posten?: Posten
}>()
const emit = defineEmits<{ close: [] }>()

const NEU = 'neu'
const form = ref({
  bereich: bereich ?? bereiche[0]?.name ?? NEU,
  neuerBereich: '',
  name: posten?.name ?? '',
  ausgaben: posten?.kalkAusgaben ?? null,
  einnahmen: posten?.kalkEinnahmen ?? null,
})
const optionen = computed(() => [
  ...bereiche.map(({ name }) => ({ value: name, label: name })),
  { value: NEU, label: 'Neuer Bereich' },
])

const { mutate: speichern, isPending } = useSpeichern(
  () =>
    apiClient.finanzen.postenSpeichern.mutate({
      veranstaltungId,
      id: posten?.id,
      bereich: form.value.bereich === NEU ? form.value.neuerBereich : form.value.bereich,
      name: form.value.name,
      kalkAusgaben: form.value.ausgaben ?? 0,
      kalkEinnahmen: form.value.einnahmen ?? 0,
    }),
  { laedt: [['finanzen']], erfolg: 'Posten gespeichert', fehler: 'Der Posten konnte nicht gespeichert werden.', danach: () => emit('close') }
)
const { mutate: loeschen } = useSpeichern(() => apiClient.finanzen.postenRemove.mutate({ veranstaltungId, id: posten!.id }), {
  laedt: [['finanzen']],
  erfolg: 'Posten gelöscht',
  fehler: 'Der Posten konnte nicht gelöscht werden.',
  danach: () => emit('close'),
})
</script>

<template>
  <FormSheet
    :title="posten ? 'Posten bearbeiten' : 'Posten hinzufügen'"
    description="Die Beträge gelten für die ganze Veranstaltung."
    :saving="isPending"
    @submit="speichern()"
    @close="emit('close')"
  >
    <BasicInput
      v-model="form.name"
      label="Name"
      placeholder="z.B. Anhänger Miete"
      :maxlength="100"
      required
    />
    <BasicSelect
      v-model="form.bereich"
      label="Bereich"
      :options="optionen"
      required
    />
    <BasicInput
      v-if="form.bereich === NEU"
      v-model="form.neuerBereich"
      label="Name des Bereichs"
      :maxlength="100"
      required
    />
    <div class="grid grid-cols-2 gap-3.5">
      <GeldFeld
        v-model="form.ausgaben"
        label="Ausgaben"
      />
      <GeldFeld
        v-model="form.einnahmen"
        label="Einnahmen"
      />
    </div>
    <template
      v-if="posten && posten.zweck === null && posten.buchungen === 0"
      #aktionen
    >
      <Button
        color="danger-outline"
        class="mr-auto"
        @click="loeschen()"
        >Löschen</Button
      >
    </template>
  </FormSheet>
</template>
