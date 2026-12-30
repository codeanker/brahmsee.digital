<script setup lang="ts">
import {
  ArrowsRightLeftIcon,
  ChevronDownIcon,
  ExclamationTriangleIcon,
  InformationCircleIcon,
} from '@heroicons/vue/24/outline'
import { computed, nextTick, ref } from 'vue'

import Badge from '@/components/UIComponents/Badge.vue'
import BelegungsBalken from '@/components/UIComponents/BelegungsBalken.vue'
import Button from '@/components/UIComponents/Button.vue'
import Card from '@/components/UIComponents/Card.vue'
import { mehrzahl } from '@/helpers/mehrzahl'
import RaumSheet from './RaumSheet.vue'
import { belegt, gruppenIn, kennzahlen, personen, summen, zahlenText, zuPruefen, zuViel, type Raum } from './rechnen'
import { useUnterbringung } from './useUnterbringung'

const { plan, bearbeitbar } = useUnterbringung()

const offen = computed(() => (plan.value ? kennzahlen(plan.value).offen : 0))
const pruefen = computed(() => (plan.value ? zuPruefen(plan.value) : []))
const namen = computed(() => new Map(plan.value?.gruppen.map(({ id, name }) => [id, name])))
const unterkuenfte = computed(() =>
  (plan.value?.unterkuenfte ?? []).map((unterkunft) => ({
    ...unterkunft,
    summe: summen(unterkunft),
    gruppen: gruppenIn(plan.value!, unterkunft),
  }))
)

// Offen ist zu Beginn, wo etwas nicht passt, sonst die erste belegte Unterkunft
const umgeschaltet = ref<Record<string, boolean>>({})
const vonSelbst = computed(() => {
  const ueberbelegt = unterkuenfte.value.filter(({ summe }) => summe.zuViel > 0)
  const erste = unterkuenfte.value.find(({ summe }) => summe.belegt > 0) ?? unterkuenfte.value[0]
  return new Set((ueberbelegt.length > 0 ? ueberbelegt : erste ? [erste] : []).map(({ id }) => id))
})
const istOffen = (id: string) => umgeschaltet.value[id] ?? vonSelbst.value.has(id)

const raumId = ref<string>()
const raum = computed(() => unterkuenfte.value.flatMap(({ raeume }) => raeume).find(({ id }) => id === raumId.value))

/** Klappt die Unterkunft auf und springt zu ihrem Raum */
async function zeigen(id: string) {
  const unterkunft = unterkuenfte.value.find(({ raeume }) => raeume.some((r) => r.id === id))
  if (!unterkunft) return
  umgeschaltet.value[unterkunft.id] = true
  await nextTick()
  const karte = document.getElementById(`raum-${id}`)
  karte?.scrollIntoView({ block: 'center', behavior: 'smooth' })
  karte?.focus({ preventScroll: true })
}
const istRaum = (id: string) => unterkuenfte.value.some(({ raeume }) => raeume.some((r) => r.id === id))

/** Ein Kästchen je Platz, dahinter eins je Person zu viel */
const plaetze = (r: Raum) => [
  ...Array.from({ length: r.plaetze }, (_, i) => (i < belegt(r) ? 'bg-primary-600' : 'border border-slate-400')),
  ...Array.from({ length: zuViel(r) }, () => 'bg-red-600'),
]
</script>

<template>
  <div
    v-if="plan"
    class="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_300px]"
  >
    <div class="min-w-0">
      <ul
        class="mb-5 flex flex-wrap gap-x-[18px] text-slate-600 dark:text-gray-400"
        aria-label="Farben der Plätze"
      >
        <li
          v-for="[text, farbe] in [
            ['belegt', 'bg-primary-600'],
            ['frei', 'border border-slate-400'],
            ['zu viel', 'bg-red-600'],
          ]"
          :key="text"
          class="flex items-center gap-[7px]"
        >
          <span
            class="size-[11px] rounded-[3px]"
            :class="farbe"
            aria-hidden="true"
          />
          {{ text }}
        </li>
      </ul>

      <p v-if="unterkuenfte.length === 0">Es gibt noch keine Unterkünfte.</p>
      <section
        v-for="{ id, name, zusatz, raeume, summe, gruppen } in unterkuenfte"
        :key="id"
        class="border-t border-gray-200 py-3.5 dark:border-gray-700"
      >
        <button
          type="button"
          class="flex w-full flex-wrap items-center gap-x-3 gap-y-1.5 rounded-md text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-700"
          :aria-expanded="istOffen(id)"
          :aria-controls="`unterkunft-${id}`"
          @click="umgeschaltet[id] = !istOffen(id)"
        >
          <span class="flex min-w-0 grow flex-wrap items-center gap-x-3 gap-y-1.5">
            <ChevronDownIcon
              class="-mr-1 size-[18px] shrink-0 stroke-2 transition-transform"
              :class="{ '-rotate-90': !istOffen(id) }"
              aria-hidden="true"
            />
            <b class="text-[17px] font-semibold">{{ name }}</b>
            <span
              v-if="zusatz && istOffen(id)"
              class="text-slate-600 dark:text-gray-400"
              >{{ zusatz }}</span
            >
            <Badge
              v-for="gruppe in gruppen"
              :key="gruppe.id"
              color="secondary"
              :text="gruppe.name"
            />
            <Badge
              v-if="summe.zuViel > 0"
              color="danger"
              :text="`${summe.zuViel} überbelegt`"
            />
          </span>
          <span class="ml-auto flex shrink-0 items-center gap-3">
            <span><b class="font-semibold">{{ summe.belegt }}</b> von {{ summe.plaetze }} belegt</span>
            <BelegungsBalken
              class="w-[110px] max-sm:hidden"
              :belegt="summe.belegt"
              :plaetze="summe.plaetze"
              ohne-text
            />
          </span>
        </button>
        <div
          v-if="istOffen(id)"
          :id="`unterkunft-${id}`"
          class="grid grid-cols-[repeat(auto-fill,minmax(148px,1fr))] gap-2.5 pt-3 max-sm:grid-cols-2"
        >
          <component
            :is="bearbeitbar ? 'button' : 'div'"
            v-for="r in raeume"
            :id="`raum-${r.id}`"
            :key="r.id"
            :type="bearbeitbar ? 'button' : undefined"
            :title="bearbeitbar ? `${r.name} bearbeiten` : undefined"
            class="flex min-w-0 flex-col justify-start rounded-[10px] border px-3 py-2.5 text-left text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-700"
            :class="[
              zuViel(r) > 0
                ? 'border-red-700 bg-red-50 dark:border-red-500 dark:bg-red-950'
                : r.reserviertFuer
                  ? 'border-gray-200 bg-slate-100 dark:border-gray-700 dark:bg-slate-800'
                  : 'border-gray-200 dark:border-gray-700',
              { 'hover:border-primary-700': bearbeitbar },
            ]"
            @click="bearbeitbar && (raumId = r.id)"
          >
            <span class="flex items-baseline justify-between gap-2">
              <b class="min-w-0 break-words text-base font-semibold">{{ r.name }}</b>
              <span
                class="shrink-0 tabular-nums"
                :class="zuViel(r) > 0 ? 'font-semibold text-red-700 dark:text-red-400' : 'text-slate-600 dark:text-gray-400'"
                >{{ belegt(r) }} / {{ r.plaetze }}</span
              >
            </span>
            <span
              class="mb-1.5 mt-1 flex flex-wrap gap-[3px]"
              aria-hidden="true"
            >
              <span
                v-for="(farbe, i) in plaetze(r)"
                :key="i"
                class="size-[9px] rounded-[2px]"
                :class="farbe"
              />
            </span>
            <span
              v-if="r.reserviertFuer"
              class="text-slate-600 dark:text-gray-400"
              >Reserviert: {{ r.reserviertFuer }}</span
            >
            <span
              v-for="belegung in r.belegungen.filter((b) => personen(b) > 0)"
              :key="belegung.unterveranstaltungId"
              class="mb-1 block"
            >
              <b class="block break-words font-semibold">{{ namen.get(belegung.unterveranstaltungId) }}</b>
              <span class="text-slate-600 dark:text-gray-400">{{ zahlenText(belegung) }}</span>
            </span>
            <span
              v-if="r.bemerkung"
              class="break-words text-slate-600 dark:text-gray-400"
              >{{ r.bemerkung }}</span
            >
          </component>
          <p
            v-if="raeume.length === 0"
            class="col-span-full mb-0 text-slate-600 dark:text-gray-400"
          >
            Hier gibt es noch keine Räume.
          </p>
        </div>
      </section>
    </div>

    <div class="flex flex-col gap-5">
      <Card :title="offen === 0 ? 'Alle verteilt' : `Noch ${mehrzahl(offen, 'Person', 'Personen')} zu verteilen`">
        <p class="mb-3">
          Hier passt du einzelne Zimmer an. Ganze Gliederungen verschiebst du unter „Verteilen“.
        </p>
        <Button
          color="secondary"
          full
          class="flex items-center"
          :to="{ name: 'Unterbringung Verteilen' }"
        >
          <ArrowsRightLeftIcon class="size-[18px]" />
          <span>Zum Verteilen</span>
        </Button>
      </Card>
      <Card title="Zu prüfen">
        <ul
          v-if="pruefen.length > 0"
          class="flex flex-col gap-3.5"
        >
          <li
            v-for="{ id, schwer, titel, text } in pruefen"
            :key="id"
            class="flex gap-2.5"
          >
            <component
              :is="schwer ? ExclamationTriangleIcon : InformationCircleIcon"
              class="size-5 shrink-0"
              :class="schwer ? 'text-red-700 dark:text-red-400' : 'text-slate-600 dark:text-gray-400'"
              aria-hidden="true"
            />
            <span class="min-w-0">
              <button
                v-if="istRaum(id)"
                type="button"
                class="block text-left font-semibold hover:underline"
                @click="zeigen(id)"
              >
                {{ titel }}
              </button>
              <b
                v-else
                class="block font-semibold"
                >{{ titel }}</b
              >
              <span class="text-slate-600 dark:text-gray-400">{{ text }}</span>
            </span>
          </li>
        </ul>
        <p
          v-else
          class="mb-0 text-slate-600 dark:text-gray-400"
        >
          Kein Raum ist überbelegt oder gemischt belegt.
        </p>
      </Card>
    </div>

    <RaumSheet
      v-if="raum"
      :key="raum.id"
      :plan="plan"
      :raum="raum"
      @close="raumId = undefined"
    />
  </div>
</template>
