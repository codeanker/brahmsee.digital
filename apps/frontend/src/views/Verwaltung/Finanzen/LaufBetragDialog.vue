<script setup lang="ts">
import { formatCent } from '@codeanker/helpers'
import { useQuery } from '@tanstack/vue-query'
import { computed, ref } from 'vue'

import { apiClient } from '@/api'
import BasicInput from '@/components/BasicInputs/BasicInput.vue'
import BasicTypeahead from '@/components/BasicInputs/BasicTypeahead.vue'
import GeldFeld from '@/components/BasicInputs/GeldFeld.vue'
import Button from '@/components/UIComponents/Button.vue'
import FormDialog from '@/components/UIComponents/FormDialog.vue'
import { useSpeichern } from '@/composables/useSpeichern'
import type { Lauf } from './useFinanzen'

/** Setzt für eine Person einen eigenen Beitrag oder Storno, auch wenn sie noch nicht im Lauf steht */
const { lauf, position, betrag } = defineProps<{ lauf: Lauf; position?: Lauf['positionen'][number]; betrag?: number }>()
const emit = defineEmits<{ close: [] }>()

type Person = { id: string; name: string }
const person = ref<Person>()
const { data: personen } = useQuery({
  queryKey: ['abrechnung', 'personen', lauf.veranstaltungId],
  queryFn: () => apiClient.abrechnung.personen.query({ veranstaltungId: lauf.veranstaltungId }),
  enabled: position === undefined,
})
const suche = async (text: string): Promise<Person[]> =>
  (personen.value ?? [])
    .map(({ id, name, gliederung }) => ({ id, name: `${name}, ${gliederung}` }))
    .filter(({ name }) => name.toLowerCase().includes(text.trim().toLowerCase()))
    .slice(0, 20)

const form = ref({ betrag: (betrag ?? null) as number | null, begruendung: position?.begruendung ?? '' })
const anmeldungId = computed(() => position?.anmeldungId ?? person.value?.id)

const { mutate: speichern, isPending } = useSpeichern(
  (nachRegel: boolean) =>
    apiClient.abrechnung.betragPatch.mutate({
      id: lauf.id,
      anmeldungId: anmeldungId.value!,
      betrag: nachRegel ? null : (form.value.betrag ?? 0),
      begruendung: form.value.begruendung,
    }),
  { laedt: [['abrechnung'], ['finanzen']], erfolg: 'Betrag geändert', fehler: 'Der Betrag konnte nicht geändert werden.', danach: () => emit('close') }
)
</script>

<template>
  <FormDialog
    :title="position ? `Betrag für ${position.person}` : 'Person hinzufügen'"
    :description="position ? undefined : 'Für eine Korrektur an einem schon abgerechneten Betrag.'"
    :saving="isPending"
    :disabled="!anmeldungId"
    @submit="speichern(false)"
    @close="emit('close')"
  >
    <BasicTypeahead
      v-if="!position"
      v-model="person"
      label="Person"
      placeholder="Name oder Gliederung"
      :query="suche"
      :input-formatter="(gewaehlt: Person) => gewaehlt?.name"
      :result-formatter="(gewaehlt: Person) => gewaehlt.name"
      required
    />
    <GeldFeld
      v-model="form.betrag"
      :label="position?.art === 'ABMELDUNG' ? 'Storno' : position ? 'Beitrag' : 'Neuer Beitrag oder Storno, insgesamt'"
      required
    />
    <BasicInput
      v-model="form.begruendung"
      label="Begründung"
      placeholder="z.B. Attest liegt vor"
      :maxlength="500"
      :required="lauf.begruendungNoetig"
    />
    <p class="mb-0 text-slate-600 dark:text-gray-400">
      Der Betrag gilt für die Anmeldung und damit auch für spätere Läufe. Im Lauf steht der Unterschied zu dem, was schon abgerechnet ist.
    </p>
    <template
      v-if="position?.abweichend && position.aenderbar"
      #aktionen
    >
      <Button
        color="outline"
        class="mr-auto"
        :disabled="isPending"
        @click="speichern(true)"
        >Nach Regel, {{ formatCent(position.aenderbar.nachRegel) }}</Button
      >
    </template>
  </FormDialog>
</template>
