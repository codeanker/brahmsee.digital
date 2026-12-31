<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import Umschalter from '@/components/UIComponents/Umschalter.vue'
import { mehrzahl } from '@/helpers/mehrzahl'
import NachGliederung from './NachGliederung.vue'
import NachUnterkunft from './NachUnterkunft.vue'
import { addiere, nochZuVerteilen, offen, personen, zahlenText, type Gruppe } from './rechnen'
import { useUnterbringung } from './useUnterbringung'
import ZuordnenDialog from './ZuordnenDialog.vue'

const route = useRoute()
const router = useRouter()
const { plan, veranstaltungId, bearbeitbar } = useUnterbringung()

const ansicht = computed({
  get: () => (route.query.nach === 'gliederung' ? 'gliederung' : 'unterkunft'),
  set: (nach) => router.replace({ query: nach === 'gliederung' ? { nach } : {} }),
})

const warten = computed(() => (plan.value ? nochZuVerteilen(plan.value) : []))
const auswahl = ref<string[]>([])
/** Ausgewählt bleibt nur, wer noch verteilt werden muss */
const gewaehlt = computed(() => warten.value.filter(({ id }) => auswahl.value.includes(id)))
const anzahl = computed(() => personen(addiere(gewaehlt.value.map((gruppe) => gruppe.offen))))

type Zuordnung = { gruppen: (Gruppe & { offen: Gruppe })[]; unterkunftId: string; ersetzen: boolean }
const zuordnung = ref<Zuordnung>()

/** Die ausgewählten Gliederungen kommen dazu, die Zahlen sind die noch fehlenden Personen */
function unterbringen(unterkunftId: string) {
  if (gewaehlt.value.length === 0) return
  zuordnung.value = {
    unterkunftId,
    ersetzen: false,
    gruppen: gewaehlt.value.map((gruppe) => ({ ...gruppe, offen: { ...gruppe, ...gruppe.offen } })),
  }
}

/** Eine Gliederung, die schon Räume hat, zieht mit allen Personen um */
function verlegen(gruppeId: string, unterkunftId: string) {
  const gruppe = plan.value?.gruppen.find(({ id }) => id === gruppeId)
  if (!gruppe || !plan.value) return
  const fehlt = offen(plan.value, gruppe)
  const ersetzen = personen(fehlt) < personen(gruppe)
  zuordnung.value = { unterkunftId, ersetzen, gruppen: [{ ...gruppe, offen: { ...gruppe, ...(ersetzen ? {} : fehlt) } }] }
}

// Beim Ziehen gilt die Auswahl oder die gezogene Karte, wenn sie nicht dazugehört
function ziehen(event: DragEvent, gruppeId: string) {
  if (!auswahl.value.includes(gruppeId)) auswahl.value = [gruppeId]
  event.dataTransfer?.setData('text/plain', gruppeId)
}

function fertig() {
  auswahl.value = []
  zuordnung.value = undefined
}

const ansichten = [
  { wert: 'unterkunft', text: 'Nach Unterkunft' },
  { wert: 'gliederung', text: 'Nach Gliederung' },
]
</script>

<template>
  <template v-if="plan">
    <section
      v-if="ansicht === 'unterkunft' && warten.length > 0"
      class="mb-5 rounded-xl border border-gray-200 bg-slate-50 px-[18px] py-[17px] dark:border-gray-700 dark:bg-slate-800"
      aria-labelledby="noch-zu-verteilen"
    >
      <div class="mb-3.5 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <h2
          id="noch-zu-verteilen"
          class="mb-0 text-base font-semibold"
        >
          Noch zu verteilen: {{ mehrzahl(warten.length, 'Gliederung', 'Gliederungen') }},
          {{ mehrzahl(personen(addiere(warten.map((gruppe) => gruppe.offen))), 'Person', 'Personen') }}
        </h2>
        <p
          v-if="bearbeitbar"
          class="mb-0 text-slate-600 dark:text-gray-400"
        >
          Eine oder mehrere auswählen, dann unten die Unterkunft wählen.<span class="hidden lg:inline"> Ziehen geht auch.</span>
        </p>
      </div>
      <div class="flex flex-wrap gap-2.5">
        <label
          v-for="gruppe in warten"
          :key="gruppe.id"
          class="flex max-w-full items-center gap-2.5 rounded-lg border px-3 py-1.5 max-sm:w-full"
          :class="[
            auswahl.includes(gruppe.id)
              ? 'border-primary-700 bg-primary-100 ring-1 ring-inset ring-primary-700 dark:bg-primary-950'
              : 'border-slate-300 bg-white dark:border-gray-600 dark:bg-dark-primary',
            { 'cursor-grab': bearbeitbar },
          ]"
          :draggable="bearbeitbar"
          @dragstart="ziehen($event, gruppe.id)"
        >
          <input
            v-if="bearbeitbar"
            v-model="auswahl"
            type="checkbox"
            :value="gruppe.id"
            class="!size-[18px]"
          />
          <span class="min-w-0">
            <b class="block font-semibold">{{ gruppe.name }}</b>
            <span class="text-sm text-slate-600 dark:text-gray-400"
              >{{ mehrzahl(personen(gruppe.offen), 'Person', 'Personen') }}: {{ zahlenText(gruppe.offen, true) }}</span
            >
          </span>
        </label>
      </div>
    </section>

    <div class="mb-6 flex flex-wrap items-center justify-between gap-3">
      <Umschalter
        v-model="ansicht"
        label="Ansicht"
        :optionen="ansichten"
      />
      <ul
        v-if="ansicht === 'unterkunft'"
        class="flex flex-wrap gap-x-[18px] gap-y-1 text-slate-600 dark:text-gray-400"
        aria-label="Farben der Räume"
      >
        <li
          v-for="[text, farbe] in [
            ['voll', 'border-primary-200 bg-primary-200 dark:border-primary-800 dark:bg-primary-800'],
            ['teilweise belegt', 'border-primary-300 bg-primary-50 dark:border-primary-700 dark:bg-primary-950'],
            ['frei', 'border-slate-400'],
            ['zu viele', 'border-red-700 bg-red-50 dark:border-red-500 dark:bg-red-950'],
          ]"
          :key="text"
          class="flex items-center gap-[7px]"
        >
          <span
            class="size-[15px] rounded border"
            :class="farbe"
            aria-hidden="true"
          />
          {{ text }}
        </li>
        <li>R = reserviert</li>
      </ul>
    </div>

    <NachUnterkunft
      v-if="ansicht === 'unterkunft'"
      :plan="plan"
      :auswahl="anzahl"
      :bearbeitbar="bearbeitbar"
      @unterbringen="unterbringen"
      @verlegen="verlegen"
    />
    <NachGliederung
      v-else
      :bearbeitbar="bearbeitbar"
      @verlegen="verlegen"
    />

    <ZuordnenDialog
      v-if="zuordnung && veranstaltungId"
      :plan="plan"
      :veranstaltung-id="veranstaltungId"
      :gruppen="zuordnung.gruppen"
      :unterkunft-id="zuordnung.unterkunftId"
      :ersetzen="zuordnung.ersetzen"
      @close="zuordnung = undefined"
      @fertig="fertig"
    />
  </template>
</template>
