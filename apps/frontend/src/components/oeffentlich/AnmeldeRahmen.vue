<script setup lang="ts">
import { computed } from 'vue'

import GliederungLogo from '@/components/UIComponents/GliederungLogo.vue'
import { useBildschirm } from '@/composables/useBildschirm'
import type { Gestaltung } from './gestaltung'
import SeitenZeichnung from './SeitenZeichnung.vue'

const { gestaltung, schmal, mittel } = defineProps<{
  /** Fehlt, solange die Veranstaltung lädt. Dann ist der Hintergrund weiß. */
  gestaltung?: Gestaltung
  gliederung?: string
  /** Nur eine Karte in der Mitte, ohne Leiste mit Logo */
  schmal?: boolean
  /** Leiste und Karte nur 900 px breit, für eine Seite mit einer Tabelle */
  mittel?: boolean
}>()

defineSlots<{
  default(): unknown
  /** Rechts in der Leiste mit dem Logo */
  aktion?(): unknown
  /** Am Smartphone über dem Blatt, zum Beispiel Zurück und die Nummer des Schritts */
  kopf?(): unknown
  /** Rechts neben der Karte, unter 1024 px darüber */
  seite?(): unknown
}>()

const { istSmartphone } = useBildschirm()
const gezeichnet = computed(() => gestaltung?.seitenstil === 'GEZEICHNET')
</script>

<template>
  <!-- Rahmen der öffentlichen Formulare: Himmel und Wiese der Farbwelt oder schlicht auf Weiß. Die Farbwelt setzt die
       Seite mit `useHelleSeite`. -->
  <div
    class="hell relative flex min-h-svh flex-col overflow-clip bg-white text-base leading-[22px] text-gray-900 print:block print:min-h-0 print:!bg-none"
    :class="{ 'bg-gradient-to-b from-fw-himmel to-fw-himmel-unten to-[62%]': gezeichnet }"
  >
    <template v-if="gezeichnet && gestaltung">
      <div
        v-if="istSmartphone"
        class="relative h-[148px] shrink-0 overflow-hidden print:hidden"
      >
        <SeitenZeichnung
          :motiv="gestaltung.zeichnung"
          class="-bottom-[190px] h-[440px]"
        />
      </div>
      <template v-else>
        <SeitenZeichnung
          motiv="WOLKEN"
          class="top-0 h-[max(560px,19.45vw)] print:hidden"
        />
        <SeitenZeichnung
          motiv="STREIFEN"
          class="bottom-0 h-[max(230px,8vw)] print:hidden"
        />
      </template>
    </template>

    <div
      v-if="$slots.kopf"
      class="mobilkopf flex items-center justify-between px-4 md:hidden print:hidden"
      :class="gezeichnet ? 'absolute inset-x-0 top-11' : 'h-[72px] shrink-0 border-b border-gray-200'"
    >
      <slot name="kopf" />
    </div>

    <template v-if="!schmal">
      <header
        class="relative mx-auto w-full shrink-0 px-8 print:hidden"
        :class="[mittel ? 'max-w-[964px]' : 'max-w-[1120px]', { 'max-md:hidden': $slots.kopf || gezeichnet }, gezeichnet ? 'pt-6' : 'max-md:px-5']"
      >
        <div
          class="flex items-center justify-between gap-4 text-[15px]"
          :class="
            gezeichnet
              ? 'h-[76px] rounded-full bg-white px-7 shadow-[0_14px_34px_-14px_rgba(15,23,42,0.28)]'
              : 'h-[88px] max-md:h-[72px]'
          "
        >
          <GliederungLogo
            :name="gliederung ?? 'Schleswig-Holstein'"
            frei
            class="min-w-0"
            :class="gezeichnet ? 'text-[17px]' : 'text-[18px]'"
          />
          <slot name="aktion" />
        </div>
      </header>
      <div
        v-if="!gezeichnet"
        class="h-px shrink-0 bg-gray-200 print:hidden"
        :class="{ 'max-md:hidden': $slots.kopf }"
      />
    </template>

    <div
      class="relative mx-auto flex w-full grow flex-col print:max-w-none print:p-0"
      :class="[
        schmal ? 'max-w-[688px] md:px-6 md:pt-10' : mittel ? 'max-w-[964px] md:px-8' : 'max-w-[1120px] md:px-8',
        gezeichnet ? 'max-md:-mt-[26px] md:pb-[190px]' : 'md:pb-14',
        !schmal && (gezeichnet ? 'md:pt-7' : 'md:pt-9'),
      ]"
    >
      <div
        class="grid grow items-start max-md:grid-rows-[1fr] print:block"
        :class="
          $slots.seite && [
            'md:grid-rows-[auto_1fr] lg:grid-rows-none',
            gezeichnet
              ? 'gap-6 lg:grid-cols-[minmax(0,1fr)_312px]'
              : 'gap-x-16 gap-y-6 lg:grid-cols-[minmax(0,1fr)_300px]',
          ]
        "
      >
        <!-- Unter 1024 px steht die Karte über dem Formular, am Smartphone im selben Blatt -->
        <div
          v-if="$slots.seite && !istSmartphone"
          class="min-w-0 lg:order-last"
        >
          <slot name="seite" />
        </div>
        <main
          class="flex min-w-0 flex-col gap-5 max-md:self-stretch max-md:bg-white max-md:px-5 max-md:pt-5 print:p-0"
          :class="
            gezeichnet &&
            'max-md:rounded-t-[26px] md:rounded-3xl md:bg-white md:px-9 md:py-8 md:shadow-[0_18px_44px_-22px_rgba(15,23,42,0.35)] print:shadow-none'
          "
        >
          <slot
            v-if="$slots.seite && istSmartphone"
            name="seite"
          />
          <slot />
        </main>
      </div>
    </div>
  </div>
</template>
