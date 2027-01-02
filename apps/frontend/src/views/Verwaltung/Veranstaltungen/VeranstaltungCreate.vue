<script setup lang="ts">
import { ArrowLeftIcon, ArrowRightIcon, CheckIcon } from '@heroicons/vue/24/outline'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { toast } from 'vue-sonner'

import { apiClient } from '@/api'
import BasicSelect from '@/components/BasicInputs/BasicSelect.vue'
import AnmeldeformularKarte from '@/components/forms/veranstaltung/AnmeldeformularKarte.vue'
import BedingungenFields from '@/components/forms/veranstaltung/BedingungenFields.vue'
import {
  emptyVeranstaltung,
  toVeranstaltungData,
  toVeranstaltungForm,
} from '@/components/forms/veranstaltung/veranstaltungForm'
import VeranstaltungFields from '@/components/forms/veranstaltung/VeranstaltungFields.vue'
import Button from '@/components/UIComponents/Button.vue'
import Card from '@/components/UIComponents/Card.vue'
import PageHeader from '@/components/UIComponents/PageHeader.vue'
import { useRouteTitle } from '@/composables/useRouteTitle'
import { errorMessage } from '@/composables/useVeranstaltungPatch'
import { CustomFieldTypeMapping } from '@codeanker/api'
import { ValidateForm } from '@codeanker/validation'

const { setTitle } = useRouteTitle()
setTitle('Hauptveranstaltung anlegen')

const router = useRouter()
const queryClient = useQueryClient()

const schritte = ['Grunddaten', 'Zeit, Ort und Plätze', 'Bedingungen', 'Fragen im Formular']
const schritt = ref(0)
const form = ref(emptyVeranstaltung())

const { data: veranstaltungen } = useQuery({
  queryKey: ['veranstaltung', 'list'],
  queryFn: () => apiClient.veranstaltung.list.query(),
})
const vorlagen = computed(() => [
  { value: '', label: 'Keine Vorlage' },
  ...[...(veranstaltungen.value ?? [])]
    .sort((a, b) => b.beginn.getTime() - a.beginn.getTime())
    .map(({ id, name }) => ({ value: id, label: name })),
])

const vorlageId = ref('')
const { data: vorlage } = useQuery({
  queryKey: ['veranstaltung', 'verwaltungGet', vorlageId],
  queryFn: () => apiClient.veranstaltung.verwaltungGet.query({ id: vorlageId.value }),
  enabled: computed(() => vorlageId.value !== ''),
})
const { data: felder } = useQuery({
  queryKey: ['customFields', 'veranstaltung', vorlageId],
  queryFn: () => apiClient.customFields.list.query({ entity: 'veranstaltung', entityId: vorlageId.value }),
  enabled: computed(() => vorlageId.value !== ''),
})
const feldIds = ref<string[]>([])
watch(felder, (value) => (feldIds.value = value?.map(({ id }) => id) ?? []))

/** Wer den Schalter umlegt, behält seinen Wert auch mit einer anderen Vorlage */
const fotoGeaendert = ref(false)
function setzeFoto(wert: boolean) {
  form.value.fotoAbfragen = wert
  fotoGeaendert.value = true
}

// Name und Termine gibt man neu ein, alles andere kommt aus der Vorlage
watch(vorlage, (value) => {
  if (!value || value.id !== vorlageId.value) return
  const { name, beginn, ende, aufbauBeginn, meldebeginn, meldeschluss } = form.value
  const fotoAbfragen = fotoGeaendert.value ? form.value.fotoAbfragen : value.fotoAbfragen
  form.value = { ...toVeranstaltungForm(value), name, beginn, ende, aufbauBeginn, meldebeginn, meldeschluss, fotoAbfragen }
})

const { mutate: anlegen, isPending } = useMutation({
  mutationFn: (entwurf: boolean) =>
    apiClient.veranstaltung.verwaltungCreate.mutate({
      data: { ...toVeranstaltungData(form.value), entwurf },
      mahlzeiten: vorlageId.value && vorlage.value ? vorlage.value.mahlzeiten.map(({ type }) => type) : undefined,
      vorlage: vorlageId.value ? { veranstaltungId: vorlageId.value, feldIds: feldIds.value } : undefined,
    }),
  onSuccess: async ({ id }, entwurf) => {
    await queryClient.invalidateQueries({ queryKey: ['veranstaltung', 'list'] })
    toast.success(entwurf ? 'Entwurf gespeichert' : 'Veranstaltung angelegt')
    await router.push({ name: 'Verwaltung Veranstaltungsdetails', params: { veranstaltungId: id } })
  },
  onError: (error) => toast.error(errorMessage(error, 'Die Veranstaltung konnte nicht angelegt werden.')),
})

const reihenfolgeFehler = computed(() => {
  const { beginn, ende, aufbauBeginn, meldebeginn, meldeschluss } = form.value
  if (beginn && ende && ende < beginn) return 'Das Ende liegt vor dem Beginn.'
  if (beginn && aufbauBeginn && beginn < aufbauBeginn) return 'Der Aufbau liegt nach dem Beginn.'
  if (meldebeginn && meldeschluss && meldeschluss < meldebeginn) return 'Der Meldeschluss liegt vor dem Meldebeginn.'
  return undefined
})

const validateForm = ref<InstanceType<typeof ValidateForm>>()

async function alsEntwurf() {
  const result = await validateForm.value?.validate()
  if (result?.valid && !reihenfolgeFehler.value) anlegen(true)
}

function weiter() {
  if (schritt.value === 1 && reihenfolgeFehler.value) return
  if (schritt.value < schritte.length - 1) schritt.value++
  else anlegen(false)
}
</script>

<template>
  <PageHeader
    title="Hauptveranstaltung anlegen"
    description="Danach können die Gliederungen eigene Veranstaltungen dazu erstellen."
  />
  <div class="grid grid-cols-1 items-start gap-5 xl:grid-cols-detail">
    <ol class="flex flex-wrap gap-x-6 gap-y-3 py-1 xl:col-span-2">
      <li
        v-for="(name, index) in schritte"
        :key="name"
      >
        <button
          type="button"
          class="flex items-center gap-3 text-left"
          :class="{
            'font-semibold': index === schritt,
            'text-gray-600 dark:text-gray-400': index > schritt,
          }"
          :disabled="index >= schritt"
          :aria-current="index === schritt ? 'step' : undefined"
          @click="schritt = index"
        >
          <span
            class="flex size-7 shrink-0 items-center justify-center rounded-full text-sm font-semibold"
            :class="index <= schritt ? 'bg-primary-700 text-white' : 'bg-gray-100 dark:bg-gray-800'"
          >
            <CheckIcon
              v-if="index < schritt"
              class="size-4"
            />
            <template v-else>{{ index + 1 }}</template>
          </span>
          {{ name }}
        </button>
      </li>
    </ol>

    <ValidateForm
      ref="validateForm"
      :key="schritt"
      class="flex min-w-0 flex-col"
      :class="{ 'gap-5': schritt === 2 }"
      @submit="weiter"
    >
      <Card
        v-if="schritt === 0"
        :title="schritte[0]!"
        class="rounded-b-none"
      >
        <VeranstaltungFields
          v-model="form"
          :gruppen="['name', 'art', 'beschreibung', 'hostname']"
        />
      </Card>
      <Card
        v-else-if="schritt === 1"
        :title="schritte[1]!"
        class="rounded-b-none"
      >
        <VeranstaltungFields
          v-model="form"
          :gruppen="['zeitraum', 'ort', 'anmeldung', 'aufbau']"
        />
        <p
          v-if="reihenfolgeFehler"
          class="mb-0 mt-3 text-red-700 dark:text-red-400"
          role="alert"
        >
          {{ reihenfolgeFehler }}
        </p>
      </Card>
      <BedingungenFields
        v-else-if="schritt === 2"
        v-model="form"
      />
      <Card
        v-else
        :title="schritte[3]!"
        class="rounded-b-none"
        description="Weitere Felder legst du danach in den Einstellungen an."
      >
        <fieldset
          v-if="vorlageId && felder?.length"
          class="flex flex-col gap-3"
        >
          <legend class="mb-3 font-medium">Aus der Vorlage übernehmen</legend>
          <label
            v-for="feld in felder"
            :key="feld.id"
            class="flex items-start gap-2.5"
          >
            <input
              v-model="feldIds"
              type="checkbox"
              class="mt-0.5"
              :value="feld.id"
            />
            <span>
              {{ feld.name }}
              <span class="block text-sm text-gray-600 dark:text-gray-400">{{
                CustomFieldTypeMapping[feld.type].human
              }}</span>
            </span>
          </label>
        </fieldset>
        <p
          v-else
          class="mb-0 text-gray-600 dark:text-gray-400"
        >
          Ohne Vorlage startet das Formular nur mit den festen Angaben: Person, Kontakt, Notfallkontakte und Verpflegung.
        </p>
      </Card>

      <div
        class="flex flex-wrap items-center justify-between gap-2 border border-gray-200 bg-gray-50 px-5 py-3.5 dark:border-gray-700 dark:bg-gray-900"
        :class="schritt === 2 ? 'rounded-xl' : 'rounded-b-xl border-t-0'"
      >
        <Button
          color="outline"
          class="flex items-center"
          :disabled="schritt === 0"
          @click="schritt--"
        >
          <ArrowLeftIcon class="size-5" />
          <span>Zurück</span>
        </Button>
        <div class="flex flex-wrap gap-2">
          <Button
            v-if="schritt > 0"
            color="outline"
            :disabled="isPending"
            @click="alsEntwurf"
            >Als Entwurf speichern</Button
          >
          <Button
            type="submit"
            class="flex items-center"
            :disabled="isPending"
          >
            <span>{{ schritt === schritte.length - 1 ? 'Veranstaltung anlegen' : 'Weiter' }}</span>
            <ArrowRightIcon
              v-if="schritt < schritte.length - 1"
              class="size-5"
            />
          </Button>
        </div>
      </div>
    </ValidateForm>

    <div class="flex min-w-0 flex-col gap-5">
      <AnmeldeformularKarte
        v-if="schritt === 3"
        :model-value="form.fotoAbfragen"
        @update:model-value="setzeFoto"
      />
      <Card title="Vorlage">
        <BasicSelect
          v-model="vorlageId"
          label="Übernehmen aus"
          breite="lang"
          :options="vorlagen"
        />
        <p class="mb-0 mt-3 text-gray-600 dark:text-gray-400">
          Bedingungen, Felder, Storno-Regeln und Programm werden kopiert. Anmeldungen nicht.
        </p>
      </Card>
    </div>
  </div>
</template>
