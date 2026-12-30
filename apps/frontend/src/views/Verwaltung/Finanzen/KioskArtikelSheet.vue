<script setup lang="ts">
import { formatCent } from '@codeanker/helpers'
import { ref } from 'vue'

import { apiClient } from '@/api'
import BasicInput from '@/components/BasicInputs/BasicInput.vue'
import BasicInputNumber from '@/components/BasicInputs/BasicInputNumber.vue'
import GeldFeld from '@/components/BasicInputs/GeldFeld.vue'
import Button from '@/components/UIComponents/Button.vue'
import FormSheet from '@/components/UIComponents/FormSheet.vue'
import { useSpeichern } from '@/composables/useSpeichern'
import type { Kiosk } from './useFinanzen'

type Artikel = Kiosk['artikel'][number]

/** Ein Artikel mit Einkaufspreis, Preis und Menge */
const { veranstaltungId, alle, artikel } = defineProps<{ veranstaltungId: string; alle: Artikel[]; artikel?: Artikel }>()
const emit = defineEmits<{ close: [] }>()

const form = ref({
  name: artikel?.name ?? '',
  einkauf: (artikel?.einkauf ?? null) as number | null,
  preis: (artikel?.preis ?? null) as number | null,
  gekauft: artikel?.gekauft ?? 0,
})
const speichereListe = (liste: (Omit<Artikel, 'id'> & { id?: string })[]) =>
  apiClient.finanzen.kioskArtikelPatch.mutate({ veranstaltungId, artikel: liste })
const optionen = { laedt: [['finanzen', 'kiosk']], danach: () => emit('close') }
const { mutate: speichern, isPending } = useSpeichern(
  () => {
    const neu = {
      id: artikel?.id,
      name: form.value.name,
      einkauf: form.value.einkauf ?? 0,
      preis: form.value.preis ?? 0,
      gekauft: form.value.gekauft ?? 0,
      rest: artikel?.rest ?? null,
    }
    return speichereListe(artikel ? alle.map((eintrag) => (eintrag.id === artikel.id ? neu : eintrag)) : [...alle, neu])
  },
  { ...optionen, erfolg: 'Artikel gespeichert', fehler: 'Der Artikel konnte nicht gespeichert werden.' }
)
const { mutate: loeschen } = useSpeichern(() => speichereListe(alle.filter(({ id }) => id !== artikel?.id)), {
  ...optionen,
  erfolg: 'Artikel gelöscht',
  fehler: 'Der Artikel konnte nicht gelöscht werden.',
})
</script>

<template>
  <FormSheet
    :title="artikel ? 'Artikel bearbeiten' : 'Artikel hinzufügen'"
    :saving="isPending"
    @submit="speichern()"
    @close="emit('close')"
  >
    <BasicInput
      v-model="form.name"
      label="Name"
      placeholder="z.B. Limonade 0,33 l"
      :maxlength="100"
      required
    />
    <div class="grid grid-cols-2 gap-3.5">
      <GeldFeld
        v-model="form.einkauf"
        label="Einkauf je Stück"
        required
      />
      <GeldFeld
        v-model="form.preis"
        label="Preis"
        required
      />
      <BasicInputNumber
        v-model="form.gekauft"
        label="Gekauft"
        :min="0"
      />
    </div>
    <p class="mb-0 text-slate-600 dark:text-gray-400">
      Je Stück bleiben {{ formatCent((form.preis ?? 0) - (form.einkauf ?? 0)) }}. Den Einkauf selbst buchst du mit seinem Beleg.
    </p>
    <template
      v-if="artikel"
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
