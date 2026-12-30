<script lang="ts">
/** Welche Angaben die Blende zeigt und speichert */
export type Bereich = 'alles' | 'person' | 'kontakt' | 'notfall' | 'verpflegung' | 'felder' | 'bemerkung'
</script>

<script setup lang="ts">
import { useMutation, useQuery } from '@tanstack/vue-query'
import { computed, ref } from 'vue'
import { toast } from 'vue-sonner'

import { apiClient } from '@/api'
import BasicTextArea from '@/components/BasicInputs/BasicTextArea.vue'
import CustomField from '@/components/CustomFields/CustomField.vue'
import PersonFelder from '@/components/forms/person/PersonFelder.vue'
import Button from '@/components/UIComponents/Button.vue'
import Sheet from '@/components/UIComponents/Sheet.vue'
import type { AnmeldungDetail } from '@/composables/useAnmeldung'
import { ValidateForm } from '@codeanker/validation'
import MahlzeitenTabelle from './MahlzeitenTabelle.vue'

const props = defineProps<{
  anmeldung: AnmeldungDetail
  bereich: Bereich
}>()

const emit = defineEmits<{
  close: []
  saved: []
}>()

const titel: Record<Bereich, string> = {
  alles: 'Anmeldung bearbeiten',
  person: 'Person bearbeiten',
  kontakt: 'Kontakt bearbeiten',
  notfall: 'Notfallkontakte bearbeiten',
  verpflegung: 'Anwesenheit und Verpflegung',
  felder: 'Zusätzliche Angaben',
  bemerkung: 'Bemerkung bearbeiten',
}

const zeigt = (bereich: Bereich) => props.bereich === bereich || (props.bereich === 'alles' && bereich !== 'felder')

const { person } = props.anmeldung

const personFelder = ref<InstanceType<typeof PersonFelder>>()
const personBereiche = (['person', 'kontakt', 'notfall', 'verpflegung'] as const).filter(zeigt)
const mahlzeitenIds = ref(props.anmeldung.mahlzeiten.map(({ id }) => id))
const uebernachtungsTage = ref([...props.anmeldung.uebernachtungsTage])
const bemerkung = ref(props.anmeldung.comment ?? '')
const felderWerte = ref<Record<string, unknown>>(
  Object.fromEntries(props.anmeldung.customFieldValues.map(({ field, value }) => [field.id, value]))
)

const { data: felder } = useQuery({
  queryKey: ['customFields', 'unterveranstaltung', props.anmeldung.unterveranstaltung.id],
  queryFn: () =>
    apiClient.customFields.list.query({
      entity: 'unterveranstaltung',
      entityId: props.anmeldung.unterveranstaltung.id,
    }),
  enabled: computed(() => zeigt('felder')),
})

const { mutate: speichern, isPending } = useMutation({
  mutationFn: async () => {
    const { id, verwaltet } = props.anmeldung

    await personFelder.value?.speichern()

    if (verwaltet && zeigt('verpflegung')) {
      await apiClient.anmeldung.verpflegungPatch.mutate({
        anmeldungId: id,
        mahlzeitenIds: mahlzeitenIds.value,
        uebernachtungsTage: uebernachtungsTage.value,
      })
    }
    if (verwaltet && zeigt('bemerkung') && bemerkung.value !== (props.anmeldung.comment ?? '')) {
      await apiClient.anmeldung.verwaltungPatch.mutate({ id, data: { comment: bemerkung.value } })
    }
    if (zeigt('felder')) {
      await apiClient.customFields.valuesUpdate.mutate({
        anmeldungId: id,
        data: Object.entries(felderWerte.value)
          .filter(([, value]) => value !== undefined && value !== null)
          .map(([fieldId, value]) => ({ id: fieldId, value: Array.isArray(value) ? value.map(String) : String(value) })),
      })
    }
  },
  onSuccess: () => {
    toast.success('Änderungen gespeichert')
    // Erst melden, dann schließen: nach dem Schließen kommt kein Ereignis mehr an
    emit('saved')
    emit('close')
  },
  onError: () => {
    toast.error('Die Änderungen konnten nicht gespeichert werden.')
    emit('saved')
  },
})
</script>

<template>
  <Sheet
    :open="true"
    :title="titel[bereich]"
    :description="`${person.firstname} ${person.lastname}`"
    @update:open="emit('close')"
  >
    <ValidateForm
      class="flex min-h-0 grow flex-col"
      @submit="speichern()"
    >
      <div class="flex min-h-0 grow flex-col gap-6 overflow-y-auto px-7 py-2">
        <PersonFelder
          v-if="personBereiche.length > 0"
          ref="personFelder"
          :person="person"
          :bereiche="personBereiche"
        >
          <MahlzeitenTabelle
            v-if="anmeldung.verwaltet"
            v-model:mahlzeiten-ids="mahlzeitenIds"
            v-model:uebernachtungs-tage="uebernachtungsTage"
            editable
            :veranstaltung="anmeldung.unterveranstaltung.veranstaltung"
          />
        </PersonFelder>

        <template v-if="zeigt('felder')">
          <div
            v-for="feld in felder"
            :key="feld.id"
          >
            <CustomField
              v-model="felderWerte[feld.id]"
              :field="feld"
            />
            <p
              v-if="feld.description"
              class="mb-0 mt-1 text-sm text-gray-500 dark:text-gray-400"
            >
              {{ feld.description }}
            </p>
          </div>
        </template>

        <BasicTextArea
          v-if="anmeldung.verwaltet && zeigt('bemerkung')"
          v-model="bemerkung"
          label="Bemerkung"
          :rows="4"
        />
      </div>

      <div class="mx-7 flex justify-end gap-2 border-t border-gray-200 py-5 dark:border-gray-700">
        <Button
          color="outline"
          @click="emit('close')"
          >Abbrechen</Button
        >
        <Button
          type="submit"
          :disabled="isPending"
          >Speichern</Button
        >
      </div>
    </ValidateForm>
  </Sheet>
</template>
