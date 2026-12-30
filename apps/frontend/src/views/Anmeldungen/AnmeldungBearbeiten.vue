<script lang="ts">
/** Welche Angaben die Blende zeigt und speichert */
export type Bereich = 'alles' | 'person' | 'kontakt' | 'notfall' | 'verpflegung' | 'felder' | 'bemerkung'
</script>

<script setup lang="ts">
import { useMutation, useQuery } from '@tanstack/vue-query'
import { computed, ref } from 'vue'
import { toast } from 'vue-sonner'

import { apiClient } from '@/api'
import AddressFields from '@/components/BasicInputs/AddressFields.vue'
import type { IAddress } from '@/components/BasicInputs/BasicAddressPicker.vue'
import BasicTextArea from '@/components/BasicInputs/BasicTextArea.vue'
import BasicTypeahead from '@/components/BasicInputs/BasicTypeahead.vue'
import CustomField from '@/components/CustomFields/CustomField.vue'
import Stammdaten, { type IStammdaten } from '@/components/forms/anmeldung/Stammdaten.vue'
import FormContactGeneral from '@/components/forms/person/FormContactGeneral.vue'
import FormEssgewohnheitGeneral, { type IEssgewohnheiten } from '@/components/forms/person/FormEssgewohnheitGeneral.vue'
import FormNotfallkontakteGeneral, {
  type INotfallKontakte,
} from '@/components/forms/person/FormNotfallkontakteGeneral.vue'
import Button from '@/components/UIComponents/Button.vue'
import Sheet from '@/components/UIComponents/Sheet.vue'
import type { AnmeldungDetail } from '@/composables/useAnmeldung'
import type { NahrungsmittelIntoleranz, RouterInput } from '@codeanker/api'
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

const stammdaten = ref<IStammdaten>({
  firstname: person.firstname,
  lastname: person.lastname,
  birthday: person.birthday,
  gender: person.gender ?? 'UNSPECIFIED',
})
const address = ref<IAddress>({
  street: person.address?.street ?? '',
  streetNumber: person.address?.streetNumber ?? '',
  zip: person.address?.zip ?? '',
  city: person.address?.city ?? '',
  country: person.address?.country ?? 'DE',
  position: { lat: person.address?.lat ?? 0, lon: person.address?.lon ?? 0 },
})
const gliederung = ref<{ id: string; name: string } | null>(person.gliederung)
const kontakt = ref({ email: person.email, telefon: person.telefon })
const notfall = ref<INotfallKontakte>({
  personen: person.notfallkontakte.map(({ firstname, lastname, telefon, istErziehungsberechtigt }) => ({
    firstname,
    lastname,
    telefon,
    istErziehungsberechtigt,
  })),
})
const hat = (art: NahrungsmittelIntoleranz) => person.nahrungsmittelIntoleranzen.includes(art)
const essen = ref<IEssgewohnheiten>({
  essgewohnheit: person.essgewohnheit ?? 'OMNIVOR',
  intoleranzen: {
    FRUCTOSE: hat('FRUCTOSE'),
    GLUTEN: hat('GLUTEN'),
    LAKTOSE: hat('LAKTOSE'),
    SCHWEIN: hat('SCHWEIN'),
  },
  weitereIntoleranzen: [...person.weitereIntoleranzen],
})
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

async function queryGliederungen(name: string) {
  return apiClient.gliederung.publicList.query({ filter: { name }, pagination: { take: 100, skip: 0 }, orderBy: [] })
}

const { mutate: speichern, isPending } = useMutation({
  mutationFn: async () => {
    const { id, verwaltet } = props.anmeldung

    // Nur die gezeigten Angaben gehen an den Server, alles andere bleibt unberührt
    const data: RouterInput['person']['patch']['data'] = {}
    if (zeigt('person')) {
      const { birthday, ...namen } = stammdaten.value
      Object.assign(data, namen, {
        birthday: birthday ?? undefined,
        address: address.value,
        gliederungId: gliederung.value?.id,
      })
    }
    if (zeigt('kontakt')) Object.assign(data, kontakt.value)
    if (zeigt('notfall')) data.notfallkontaktPersonen = notfall.value.personen
    if (zeigt('verpflegung')) {
      const { essgewohnheit, intoleranzen, weitereIntoleranzen } = essen.value
      data.essgewohnheit = essgewohnheit
      data.weitereIntoleranzen = weitereIntoleranzen
      data.nahrungsmittelIntoleranzen = Object.entries(intoleranzen)
        .filter(([, aktiv]) => aktiv)
        .map(([art]) => art as NahrungsmittelIntoleranz)
    }
    if (Object.keys(data).length > 0) {
      await apiClient.person.patch.mutate({ id: person.id, data })
    }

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
          .map(([fieldId, value]) => ({ id: fieldId, value: String(value) })),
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
        <template v-if="zeigt('person')">
          <Stammdaten v-model="stammdaten" />
          <AddressFields v-model="address" />
          <BasicTypeahead
            v-model="gliederung"
            :query="queryGliederungen"
            :input-formatter="(result) => result?.name"
            :result-formatter="(result) => result.name"
            :strict="true"
            required
            label="Gliederung"
            placeholder="Gliederung eingeben"
          />
        </template>

        <FormContactGeneral
          v-if="zeigt('kontakt')"
          v-model="kontakt"
        />

        <div v-if="zeigt('notfall')">
          <FormNotfallkontakteGeneral v-model="notfall" />
        </div>

        <template v-if="zeigt('verpflegung')">
          <MahlzeitenTabelle
            v-if="anmeldung.verwaltet"
            v-model:mahlzeiten-ids="mahlzeitenIds"
            v-model:uebernachtungs-tage="uebernachtungsTage"
            editable
            :veranstaltung="anmeldung.unterveranstaltung.veranstaltung"
          />
          <div><FormEssgewohnheitGeneral v-model="essen" /></div>
        </template>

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
