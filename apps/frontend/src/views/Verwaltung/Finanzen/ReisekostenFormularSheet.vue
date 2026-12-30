<script setup lang="ts">
import { dayjs, formatCent } from '@codeanker/helpers'
import { EyeIcon, PlusIcon, TrashIcon } from '@heroicons/vue/24/outline'
import { computed, ref } from 'vue'

import { apiClient } from '@/api'
import BasicDatepicker from '@/components/BasicInputs/BasicDatepicker.vue'
import BasicInput from '@/components/BasicInputs/BasicInput.vue'
import BasicSwitch from '@/components/BasicInputs/BasicSwitch.vue'
import BasicTextArea from '@/components/BasicInputs/BasicTextArea.vue'
import Button from '@/components/UIComponents/Button.vue'
import Dialog from '@/components/UIComponents/Dialog.vue'
import FormSheet from '@/components/UIComponents/FormSheet.vue'
import Hinweis from '@/components/UIComponents/Hinweis.vue'
import RadioKarten from '@/components/UIComponents/RadioKarten.vue'
import { useSpeichern } from '@/composables/useSpeichern'
import { alsTag } from '@/helpers/rollenzeitraum'
import { sendeErgebnis } from './reisekostenText'
import type { Freigaben } from './useFinanzen'

/** Persönliches Formular eines Crewmitglieds: Satz, Fahrten, Nachricht und Frist */
const { person, freigaben } = defineProps<{ person: Freigaben['crew'][number]; freigaben: Freigaben }>()
const emit = defineEmits<{ close: [] }>()

const { freigabe, vorschlag } = person
const name = `${person.person.firstname} ${person.person.lastname}`
const mittags = (datum: Date | null | undefined) => (datum ? new Date(`${dayjs(datum).format('YYYY-MM-DD')}T12:00`) : undefined)

const form = ref({
  erlaubt: freigabe?.erlaubt ?? true,
  satz: freigabe?.material ? ('material' as const) : ('staffel' as 'staffel' | 'material'),
  transportiert: freigabe?.transportiert ?? '',
  hin: freigabe ? freigabe.hinfahrtAm !== null : true,
  hinfahrtAm: mittags(freigabe?.hinfahrtAm ?? vorschlag.hinfahrtAm),
  rueck: freigabe ? freigabe.rueckfahrtAm !== null : true,
  rueckfahrtAm: mittags(freigabe?.rueckfahrtAm ?? vorschlag.rueckfahrtAm),
  termine: (freigabe?.termine ?? []).map(({ name, datum }) => ({ name, datum: mittags(datum) })),
  weitereFahrten: freigabe?.weitereFahrten ?? false,
  nachricht: freigabe?.nachricht ?? '',
  abgabeBis: mittags(freigabe ? freigabe.abgabeBis : freigaben.frist),
})
const daten = computed(() => ({
  erlaubt: form.value.erlaubt,
  material: form.value.satz === 'material',
  transportiert: form.value.satz === 'material' ? form.value.transportiert : '',
  hinfahrtAm: form.value.hin ? alsTag(form.value.hinfahrtAm) : null,
  rueckfahrtAm: form.value.rueck ? alsTag(form.value.rueckfahrtAm) : null,
  termine: form.value.termine.map(({ name, datum }) => ({ name, datum: alsTag(datum)! })),
  weitereFahrten: form.value.weitereFahrten,
  nachricht: form.value.nachricht,
  abgabeBis: alsTag(form.value.abgabeBis),
}))
/** Termine wie ein Vorbereitungstreffen, die schon bei anderen im Formular stehen */
const bekannte = computed(() => {
  const alle = freigaben.crew.flatMap(({ freigabe }) => freigabe?.termine ?? [])
  const je = new Map(alle.map((termin) => [`${termin.name}/${dayjs(termin.datum).format('YYYY-MM-DD')}`, termin]))
  return Array.from(je.values()).filter(({ name }) => !form.value.termine.some((termin) => termin.name === name))
})
const satzOptionen = [
  { value: 'staffel' as const, label: 'Staffel', description: 'Kilometerpauschale laut Reisekostenordnung' },
  { value: 'material' as const, label: 'Material transportiert', description: `${formatCent(freigaben.materialJeKm)} je km` },
]

const sendet = computed(() => form.value.erlaubt && person.hatKonto)
const { mutate: speichern, isPending } = useSpeichern(
  async (senden: boolean) => {
    const { anmeldungId } = person
    await apiClient.reisekosten.formularSpeichern.mutate({ anmeldungId, daten: daten.value })
    if (!senden) return 'Formular gespeichert'
    return sendeErgebnis(
      await apiClient.reisekosten.formularSenden.mutate({ veranstaltungId: freigaben.veranstaltungId, anmeldungIds: [anmeldungId] })
    )
  },
  { laedt: [['finanzen']], erfolg: (text) => text, fehler: 'Das Formular konnte nicht gespeichert werden.', danach: () => emit('close') }
)
const { data: vorschau, mutate: zeigeVorschau, reset: schliesseVorschau, isPending: laedtVorschau } = useSpeichern(
  () => {
    const { material, transportiert, nachricht, abgabeBis } = daten.value
    return apiClient.reisekosten.formularVorschau.query({
      anmeldungId: person.anmeldungId,
      daten: { material, transportiert, nachricht, abgabeBis },
    })
  },
  { laedt: [], fehler: 'Die Vorschau konnte nicht geladen werden.' }
)
</script>

<template>
  <FormSheet
    :title="`Formular für ${name}`"
    :description="['Crew', person.aufgabe].filter(Boolean).join(', ')"
    :action="sendet ? 'Per E-Mail senden' : 'Speichern'"
    :saving="isPending"
    @submit="speichern(sendet)"
    @close="emit('close')"
  >
    <BasicSwitch
      v-model="form.erlaubt"
      label="Darf Reisekosten abrechnen"
    />
    <template v-if="form.erlaubt">
      <Hinweis
        v-if="!person.hatKonto"
        art="warnung"
      >
        {{ person.person.firstname }} hat noch kein Konto und kann das Formular deshalb nicht öffnen. Speichern geht, senden erst mit Konto.
      </Hinweis>
      <RadioKarten
        v-model="form.satz"
        label="Satz"
        :options="satzOptionen"
      />
      <BasicInput
        v-if="form.satz === 'material'"
        v-model="form.transportiert"
        label="Was wurde transportiert?"
        placeholder="z.B. Zelte und Technik"
        :maxlength="200"
        required
      />
      <fieldset class="flex flex-col gap-2.5">
        <legend class="mb-1.5 text-[15px] font-semibold">Fahrten im Formular</legend>
        <div
          v-for="{ feld, am, text } in [
            { feld: 'hin' as const, am: 'hinfahrtAm' as const, text: 'Hinfahrt' },
            { feld: 'rueck' as const, am: 'rueckfahrtAm' as const, text: 'Rückfahrt' },
          ]"
          :key="feld"
          class="grid grid-cols-[1fr_170px] items-center gap-3"
        >
          <label class="flex cursor-pointer items-center gap-2.5">
            <input
              v-model="form[feld]"
              type="checkbox"
              class="checkbox"
            />
            {{ text }}
          </label>
          <BasicDatepicker
            v-if="form[feld]"
            v-model="form[am]"
            :name="`Datum der ${text}`"
            text-input
            required
            :enable-time-picker="false"
          />
        </div>
        <div
          v-for="(termin, i) in form.termine"
          :key="i"
          class="grid grid-cols-[1fr_130px_36px] items-end gap-2"
        >
          <BasicInput
            v-model="termin.name"
            :label="i === 0 ? 'Weiterer Termin' : ''"
            :name="`Name des ${i + 1}. Termins`"
            placeholder="z.B. Vorbereitungstreffen"
            :maxlength="100"
            required
          />
          <BasicDatepicker
            v-model="termin.datum"
            :name="`Datum des ${i + 1}. Termins`"
            text-input
            required
            :enable-time-picker="false"
          />
          <button
            type="button"
            class="mb-1 rounded-lg border border-slate-300 p-2 hover:text-red-700 dark:border-gray-600"
            :aria-label="`${termin.name || 'Termin'} entfernen`"
            @click="form.termine.splice(i, 1)"
          >
            <TrashIcon class="size-5" />
          </button>
        </div>
        <div class="flex flex-wrap gap-x-4 gap-y-1">
          <button
            v-for="termin in bekannte"
            :key="termin.name"
            type="button"
            class="flex items-center gap-1 font-medium text-primary-700 underline dark:text-primary-400"
            @click="form.termine.push({ name: termin.name, datum: mittags(termin.datum) })"
          >
            <PlusIcon class="size-4" />{{ termin.name }} am {{ dayjs(termin.datum).format('D. MMMM') }}
          </button>
          <button
            type="button"
            class="flex items-center gap-1 font-medium text-primary-700 underline dark:text-primary-400"
            @click="form.termine.push({ name: '', datum: undefined })"
          >
            <PlusIcon class="size-4" />Termin hinzufügen
          </button>
        </div>
      </fieldset>
      <div>
        <BasicSwitch
          v-model="form.weitereFahrten"
          label="Weitere Fahrten erlauben"
        />
        <p class="mb-0 ml-[58px] text-slate-600 dark:text-gray-400">Die Person kann dann eigene Fahrten ergänzen.</p>
      </div>
      <BasicTextArea
        v-model="form.nachricht"
        label="Persönliche Nachricht"
        placeholder="Steht in der E-Mail und im Formular"
        :maxlength="1000"
      />
      <BasicDatepicker
        v-model="form.abgabeBis"
        label="Abgeben bis"
        text-input
        :enable-time-picker="false"
      />
    </template>
    <template
      v-if="form.erlaubt"
      #aktionen
    >
      <div class="mr-auto flex gap-2">
        <Button
          color="outline"
          class="flex items-center"
          :disabled="laedtVorschau"
          @click="zeigeVorschau()"
        >
          <EyeIcon class="size-5" />
          <span>Vorschau</span>
        </Button>
        <Button
          v-if="sendet && freigabe"
          color="outline"
          :disabled="isPending"
          @click="speichern(false)"
          >Nur speichern</Button
        >
      </div>
    </template>
  </FormSheet>
  <Dialog
    v-if="vorschau"
    title="Vorschau der E-Mail"
    :description="`Geht an ${name}`"
    @close="schliesseVorschau"
  >
    <iframe
      :srcdoc="vorschau.html"
      sandbox=""
      title="Vorschau der E-Mail"
      class="h-[60vh] w-full rounded-lg border border-gray-200 bg-white dark:border-gray-700"
    />
    <template #aktionen>
      <Button
        color="outline"
        @click="schliesseVorschau"
        >Schließen</Button
      >
    </template>
  </Dialog>
</template>
