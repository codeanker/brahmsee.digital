<script setup lang="ts">
import { PlusIcon, TrashIcon, XMarkIcon } from '@heroicons/vue/24/outline'
import { useQuery } from '@tanstack/vue-query'
import { computed, watch } from 'vue'

import { apiClient } from '@/api'
import BasicDatepicker from '@/components/BasicInputs/BasicDatepicker.vue'
import BasicInput from '@/components/BasicInputs/BasicInput.vue'
import BasicInputNumber from '@/components/BasicInputs/BasicInputNumber.vue'
import StreckenKarte from '@/components/Reisekosten/StreckenKarte.vue'
import Button from '@/components/UIComponents/Button.vue'
import { mehrzahl } from '@/helpers/mehrzahl'
import { alsTag } from '@/helpers/rollenzeitraum'
import AdressFeld from './AdressFeld.vue'
import { kilometer, satzFuer, type Autofahrt, type Formular } from './formular'

/** Eine Fahrt mit dem Auto: Strecke, Tage und wer mitgefahren ist */
const { formular, nummer } = defineProps<{
  formular: Formular
  /** Steht in der Überschrift, wenn es mehrere Fahrten gibt */
  nummer?: number
}>()
const emit = defineEmits<{ entfernen: []; andereRueckfahrt: [] }>()
const fahrt = defineModel<Autofahrt>({ required: true })

const satz = computed(() => satzFuer(formular.saetze, fahrt.value.hinAm ?? fahrt.value.rueckAm))
const mitKoordinaten = computed(() => fahrt.value.orte.every(({ lat, lon }) => lat !== null && lon !== null))
const orte = computed(() => fahrt.value.orte.map(({ text, ort, lat, lon }) => ({ text, ort, lat, lon })))
const { data: strecke, isFetching } = useQuery({
  queryKey: ['reisekosten', 'strecke', formular.id, orte, computed(() => satz.value?.strecke)],
  queryFn: () =>
    apiClient.reisekosten.strecke.query({
      freigabeId: formular.id,
      orte: orte.value,
      tag: alsTag(fahrt.value.hinAm ?? fahrt.value.rueckAm ?? new Date())!,
    }),
  enabled: computed(() => formular.kartendienst && mitKoordinaten.value),
  staleTime: Infinity,
})
watch(
  [strecke, isFetching],
  () => {
    if (!isFetching.value) fahrt.value.kmBerechnet = strecke.value?.km ?? null
  },
  { immediate: true }
)

const dauer = computed(() => {
  if (!strecke.value) return ''
  const stunden = Math.floor(strecke.value.minuten / 60)
  const minuten = strecke.value.minuten % 60
  return [stunden > 0 && mehrzahl(stunden, 'Stunde', 'Stunden'), minuten > 0 && mehrzahl(minuten, 'Minute', 'Minuten')]
    .filter(Boolean)
    .join(' ')
})
const name = (i: number) => {
  const { ort, text } = fahrt.value.orte.at(i)!
  return ort || text
}
const bekannte = computed(() =>
  [
    { name: 'Meine Adresse', halt: formular.vorlage.start },
    { name: 'Ort der Veranstaltung', halt: formular.vorlage.ziel },
  ].filter(({ halt }) => halt.text !== '')
)
const art = (i: number) => (i === 0 ? 'Von' : i === fahrt.value.orte.length - 1 ? 'Nach' : 'Über')

function eigeneKilometer() {
  fahrt.value.km = fahrt.value.kmBerechnet
  fahrt.value.eigeneKm = true
}
</script>

<template>
  <section
    class="karte-breit"
    :aria-label="nummer ? `Strecke der ${nummer}. Fahrt` : 'Deine Strecke'"
  >
    <div class="mb-4 flex items-start justify-between gap-3 max-md:mb-2">
      <div>
        <h2 class="mb-0 text-lg font-semibold">
          {{ nummer ? `${nummer}. Fahrt` : 'Deine Strecke' }}{{ fahrt.hinZweck ? `, ${fahrt.hinZweck}` : '' }}
        </h2>
        <p class="mb-0 text-slate-600 dark:text-gray-400 max-md:hidden">
          {{ formular.kartendienst ? 'Die Kilometer werden aus den Adressen berechnet.' : 'Trage die Kilometer für eine Richtung selbst ein.' }}
        </p>
      </div>
      <button
        v-if="nummer"
        type="button"
        class="rounded-lg border border-gray-200 p-2 hover:text-red-700 dark:border-gray-700"
        :aria-label="`${nummer}. Fahrt entfernen`"
        @click="emit('entfernen')"
      >
        <TrashIcon class="size-5" />
      </button>
    </div>
    <div class="flex flex-col gap-2">
      <div
        v-for="(_, i) in fahrt.orte"
        :key="i"
        class="flex items-center gap-2"
      >
        <AdressFeld
          v-model="fahrt.orte[i]"
          class="min-w-0"
          :art="art(i)"
          :freigabe-id="formular.id"
          :bekannte="bekannte"
        />
        <button
          v-if="art(i) === 'Über'"
          type="button"
          class="rounded-lg p-2 hover:text-red-700"
          aria-label="Zwischenziel entfernen"
          @click="fahrt.orte.splice(i, 1)"
        >
          <XMarkIcon class="size-5" />
        </button>
      </div>
    </div>
    <Button
      v-if="fahrt.orte.length < 8"
      color="outline"
      klein
      class="mt-3.5 flex items-center"
      @click="fahrt.orte.splice(-1, 0, { text: '', ort: '', lat: null, lon: null })"
    >
      <PlusIcon class="size-5" />
      <span>Zwischenziel hinzufügen</span>
    </Button>
    <StreckenKarte
      v-if="strecke?.karte"
      class="mt-3.5"
      :karte="strecke.karte"
      :von="name(0)"
      :nach="name(-1)"
    />

    <p
      v-if="isFetching"
      class="mb-0 mt-4 text-slate-600 dark:text-gray-400"
      role="status"
    >
      Die Strecke wird berechnet …
    </p>
    <div
      v-else-if="fahrt.kmBerechnet !== null && !fahrt.eigeneKm"
      class="mt-4 flex items-center justify-between gap-3"
    >
      <p class="mb-0">
        <span class="block font-semibold">{{ kilometer(fahrt) }} km{{ dauer && `, etwa ${dauer}` }}</span>
        <span class="block text-sm text-slate-600 dark:text-gray-400"
          >{{ satz?.strecke === 'KUERZESTE' ? 'Kürzeste' : 'Schnellste' }} Strecke, automatisch berechnet</span
        >
      </p>
      <button
        v-if="satz?.abweichungErlaubt"
        type="button"
        class="shrink-0 font-medium text-primary-700 underline dark:text-primary-400"
        @click="eigeneKilometer"
      >
        <span class="max-md:hidden">Strecke stimmt nicht</span>
        <span class="md:hidden">Stimmt nicht</span>
      </button>
    </div>
    <div
      v-else
      class="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-[180px_1fr]"
    >
      <BasicInputNumber
        :model-value="fahrt.km ?? undefined"
        label="Kilometer, eine Richtung"
        placeholder="0 km"
        suffix=" km"
        :min="1"
        :max="5000"
        :max-fraction-digits="0"
        @update:model-value="(km) => (fahrt.km = typeof km === 'number' ? km : null)"
      />
      <template v-if="fahrt.eigeneKm">
        <BasicInput
          v-model="fahrt.abweichung"
          label="Warum weichen sie ab?"
          placeholder="z.B. Umleitung wegen Vollsperrung"
          :maxlength="300"
          required
        />
        <p class="mb-0 text-slate-600 dark:text-gray-400 sm:col-span-2">
          Berechnet sind {{ fahrt.kmBerechnet }} km.
          <button
            type="button"
            class="font-medium text-primary-700 underline dark:text-primary-400"
            @click="fahrt.eigeneKm = false"
          >
            Berechnete Strecke nehmen
          </button>
        </p>
      </template>
      <p
        v-else
        class="mb-0 self-end pb-2.5 text-slate-600 dark:text-gray-400"
      >
        {{
          formular.kartendienst && mitKoordinaten
            ? 'Die Strecke lässt sich gerade nicht berechnen.'
            : formular.kartendienst
              ? 'Berechnet wird, sobald alle Adressen aus den Vorschlägen gewählt sind.'
              : 'Zum Beispiel laut Tacho oder Routenplaner.'
        }}
      </p>
    </div>
  </section>

  <section
    class="karte-breit"
    :aria-label="nummer ? `Tage der ${nummer}. Fahrt` : 'Wann bist du gefahren?'"
  >
    <h2 class="mb-4 text-lg font-semibold max-md:sr-only">Wann bist du gefahren?</h2>
    <div class="grid grid-cols-2 gap-3.5 max-[359px]:grid-cols-1">
      <BasicDatepicker
        v-model="fahrt.hinAm"
        :label="fahrt.zurueck ? 'Hinfahrt' : 'Tag der Fahrt'"
        text-input
        required
        :enable-time-picker="false"
      />
      <BasicDatepicker
        v-if="fahrt.zurueck"
        v-model="fahrt.rueckAm"
        label="Rückfahrt"
        text-input
        required
        :enable-time-picker="false"
      />
    </div>
    <label class="mt-4 flex cursor-pointer items-center gap-2.5">
      <input
        v-model="fahrt.zurueck"
        type="checkbox"
        class="checkbox"
      />
      Rückfahrt auf derselben Strecke
    </label>
    <button
      v-if="!fahrt.zurueck"
      type="button"
      class="mt-2.5 font-medium text-primary-700 underline dark:text-primary-400"
      @click="emit('andereRueckfahrt')"
    >
      Rückfahrt auf anderer Strecke eintragen
    </button>
    <div
      v-if="satz?.mitfahrendeAbfragen"
      class="mt-5"
    >
      <BasicInput
        v-model="fahrt.mitfahrende"
        label="Wer saß mit im Auto? (freiwillig)"
        placeholder="Vor- und Nachname"
        :maxlength="200"
      />
      <p class="mb-0 mt-1.5 text-sm text-slate-600 dark:text-gray-400">Für eine Fahrt bekommt nur eine Person die Kilometer erstattet.</p>
    </div>
  </section>
</template>
