<script setup lang="ts">
import { computed, ref } from 'vue'

import { apiClient } from '@/api'
import BasicSelect from '@/components/BasicInputs/BasicSelect.vue'
import BasicTypeahead from '@/components/BasicInputs/BasicTypeahead.vue'
import FormSheet from '@/components/UIComponents/FormSheet.vue'
import { useSpeichern } from '@/composables/useSpeichern'
import type { RouterOutput } from '@codeanker/api'
import { naechteVon } from '@codeanker/api'
import type { Crew } from './rechnen'
import { crewLaedt, useCrew } from './useCrew'
import Zeitraum from './Zeitraum.vue'

type Treffer = RouterOutput['crew']['personen'][number]

const { crew } = defineProps<{ crew: Crew }>()
const emit = defineEmits<{ close: [] }>()
const { veranstaltungId } = useCrew()

const person = ref<Treffer | null>()
const zeitraum = ref({ anreise: crew.beginn, abreise: crew.ende, naechte: naechteVon(crew.beginn, crew.ende) })
const aufgabeId = ref('')
const ausschreibungId = ref(crew.ausschreibungen[0]!.id)

const suchen = (term: string) => apiClient.crew.personen.query({ veranstaltungId: veranstaltungId.value!, term })
const text = (wert: Treffer | null | undefined) => (wert ? `${wert.firstname} ${wert.lastname}` : '')
const zusatz = ({ gliederung, angemeldet }: Treffer) => [gliederung, angemeldet && 'schon angemeldet'].filter(Boolean)
const fehler = computed(() =>
  person.value?.angemeldet ? `${person.value.firstname} ist bei dieser Veranstaltung schon angemeldet.` : undefined
)

const { mutate: speichern, isPending } = useSpeichern(
  () =>
    apiClient.crew.personCreate.mutate({
      veranstaltungId: veranstaltungId.value!,
      ausschreibungId: ausschreibungId.value,
      personId: person.value!.id,
      zeitraum: zeitraum.value,
      aufgabeId: aufgabeId.value || null,
    }),
  {
    laedt: crewLaedt,
    erfolg: () => `${text(person.value)} gehört jetzt zur Crew`,
    fehler: 'Die Person konnte nicht hinzugefügt werden.',
    danach: () => emit('close'),
  }
)
</script>

<template>
  <FormSheet
    title="Person hinzufügen"
    description="Die Anmeldung ist sofort bestätigt. Eine E-Mail geht nicht raus."
    action="Hinzufügen"
    :saving="isPending"
    :disabled="!person || person.angemeldet"
    @submit="speichern()"
    @close="emit('close')"
  >
    <div class="kurzes-feld">
      <BasicTypeahead
        v-model="person"
        label="Person"
        required
        strict
        placeholder="Name suchen"
        :query="suchen"
        :input-formatter="text"
        :result-formatter="(wert: Treffer) => [text(wert), ...zusatz(wert)].join(', ')"
      />
      <p
        class="mb-0 mt-1.5 text-sm"
        :class="fehler ? 'text-red-700 dark:text-red-400' : 'text-slate-600 dark:text-gray-400'"
        role="status"
      >
        {{ fehler ?? 'Gefunden werden Personen, die schon einmal angemeldet waren oder ein Konto haben.' }}
      </p>
    </div>
    <BasicSelect
      v-if="crew.ausschreibungen.length > 1"
      v-model="ausschreibungId"
      label="Ausschreibung"
      :options="crew.ausschreibungen.map(({ id, name }) => ({ value: id, label: name }))"
    />
    <Zeitraum
      v-model="zeitraum"
      :naechte="crew.naechte"
    />
    <BasicSelect
      v-if="crew.aufgaben.length > 0"
      v-model="aufgabeId"
      label="Aufgabe"
      :options="[{ value: '', label: 'Noch keine' }, ...crew.aufgaben.map(({ id, name }) => ({ value: id, label: name }))]"
    />
  </FormSheet>
</template>
