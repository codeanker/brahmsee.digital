<script setup lang="ts">
import { computed, ref } from 'vue'

import { apiClient } from '@/api'
import BasicCheckbox from '@/components/BasicInputs/BasicCheckbox.vue'
import FormDialog from '@/components/UIComponents/FormDialog.vue'
import { useSpeichern } from '@/composables/useSpeichern'
import { mehrzahl } from '@/helpers/mehrzahl'
import { sendeErgebnis } from './reisekostenText'
import type { Freigaben } from './useFinanzen'

/** Gibt mehrere Personen der Crew auf einmal frei */
const { freigaben } = defineProps<{ freigaben: Freigaben }>()
const emit = defineEmits<{ close: [] }>()

const suche = ref('')
const gewaehlt = ref<string[]>([])
const senden = ref(true)
const moegliche = computed(() => freigaben.crew.filter(({ freigabe }) => !freigabe?.erlaubt))
const gefunden = computed(() =>
  moegliche.value.filter(({ person, aufgabe }) =>
    `${person.firstname} ${person.lastname} ${aufgabe ?? ''}`.toLowerCase().includes(suche.value.trim().toLowerCase())
  )
)
const alle = computed(() => gefunden.value.length > 0 && gefunden.value.every(({ anmeldungId }) => gewaehlt.value.includes(anmeldungId)))
function alleWaehlen() {
  const ids = gefunden.value.map(({ anmeldungId }) => anmeldungId)
  gewaehlt.value = alle.value ? gewaehlt.value.filter((id) => !ids.includes(id)) : Array.from(new Set([...gewaehlt.value, ...ids]))
}

const { mutate: freigeben, isPending } = useSpeichern(
  async () => {
    await apiClient.reisekosten.erlauben.mutate({ anmeldungIds: gewaehlt.value, erlaubt: true })
    if (!senden.value) return `${mehrzahl(gewaehlt.value.length, 'Person', 'Personen')} freigegeben`
    return sendeErgebnis(
      await apiClient.reisekosten.formularSenden.mutate({ veranstaltungId: freigaben.veranstaltungId, anmeldungIds: gewaehlt.value })
    )
  },
  { laedt: [['finanzen']], erfolg: (text) => text, fehler: 'Die Personen konnten nicht freigegeben werden.', danach: () => emit('close') }
)
</script>

<template>
  <FormDialog
    title="Personen freigeben"
    description="Freigegebene rechnen mit der Staffel ab. Den Satz für Material stellst du danach je Person ein."
    :action="senden ? 'Freigeben und senden' : 'Freigeben'"
    :saving="isPending"
    :disabled="gewaehlt.length === 0"
    @submit="freigeben()"
    @close="emit('close')"
  >
    <p
      v-if="moegliche.length === 0"
      class="mb-0"
    >
      Die ganze Crew ist schon freigegeben.
    </p>
    <template v-else>
      <label>
        <span class="mb-1.5 block font-medium">Crewmitglied suchen</span>
        <input
          v-model="suche"
          type="search"
          placeholder="Name oder Aufgabe"
          class="input-style"
        />
      </label>
      <div>
        <button
          type="button"
          class="mb-2 font-medium text-primary-700 underline dark:text-primary-400"
          @click="alleWaehlen"
        >
          {{ alle ? 'Auswahl aufheben' : 'Alle auswählen' }}
        </button>
        <label
          v-for="{ anmeldungId, person, aufgabe, hatKonto } in gefunden"
          :key="anmeldungId"
          class="flex cursor-pointer items-center gap-3 border-t border-gray-200 py-2.5 dark:border-gray-700"
        >
          <input
            v-model="gewaehlt"
            type="checkbox"
            class="checkbox"
            :value="anmeldungId"
          />
          <span class="min-w-0 grow">{{ person.firstname }} {{ person.lastname }}</span>
          <span class="text-right text-sm text-slate-600 dark:text-gray-400">{{
            [aufgabe, !hatKonto && 'ohne Konto'].filter(Boolean).join(', ')
          }}</span>
        </label>
        <p
          v-if="gefunden.length === 0"
          class="mb-0"
        >
          Niemand gefunden.
        </p>
      </div>
      <BasicCheckbox
        v-model="senden"
        label="Formular gleich per E-Mail senden"
      />
    </template>
  </FormDialog>
</template>
