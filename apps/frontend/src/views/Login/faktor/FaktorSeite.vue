<script setup lang="ts">
import { ArrowLeftIcon } from '@heroicons/vue/24/outline'

import KontoSeite from '@/components/LayoutComponents/KontoSeite.vue'

/** Seite rund um den zweiten Faktor. Auf dem Smartphone steht oben „Zurück“, sonst unten der Text aus `zurueck`. */
defineProps<{ title: string; description: string; /** Beim Einrichten, ab 1 */ schritt?: number; zurueck?: string }>()
const emit = defineEmits<{ zurueck: [] }>()

const schritte = ['Auswählen', 'Verbinden', 'Codes sichern']
</script>

<template>
  <KontoSeite
    :title="title"
    :description="description"
    mobil-ohne-logo
  >
    <template
      v-if="zurueck"
      #oben
    >
      <button
        type="button"
        class="flex h-11 items-center gap-2 self-start font-medium sm:hidden"
        @click="emit('zurueck')"
      >
        <ArrowLeftIcon class="size-5" />
        Zurück
      </button>
    </template>
    <ol
      v-if="schritt"
      :aria-label="`Schritt ${schritt} von ${schritte.length}`"
      class="mb-0 flex list-none gap-2 pl-0 text-[13px] leading-[18px]"
    >
      <li
        v-for="(name, index) in schritte"
        :key="name"
        class="flex flex-1 flex-col gap-1.5"
        :class="[
          index < schritt ? '' : 'text-slate-600 dark:text-gray-400',
          index + 1 === schritt ? 'font-semibold' : 'font-medium',
        ]"
        :aria-current="index + 1 === schritt ? 'step' : undefined"
      >
        <span
          class="h-[5px] rounded-full"
          :class="index < schritt ? 'bg-primary-700 dark:bg-primary-600' : 'bg-gray-200 dark:bg-gray-700'"
        />
        {{ name }}
      </li>
    </ol>
    <slot />
    <button
      v-if="zurueck"
      type="button"
      class="link self-center text-[14px] max-sm:hidden"
      @click="emit('zurueck')"
    >
      {{ zurueck }}
    </button>
  </KontoSeite>
</template>
