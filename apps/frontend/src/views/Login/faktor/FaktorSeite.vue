<script setup lang="ts">
import LoginLayout from '@/layouts/LoginLayout.vue'

/** Seite rund um den zweiten Faktor, unten steht der Link aus `zurueck` */
defineProps<{ title: string; description: string; /** Beim Einrichten, ab 1 */ schritt?: number; zurueck?: string }>()
const emit = defineEmits<{ zurueck: [] }>()

const schritte = ['Auswählen', 'Verbinden', 'Codes sichern']
</script>

<template>
  <LoginLayout
    :title="title"
    :description="description"
  >
    <ol
      v-if="schritt"
      :aria-label="`Schritt ${schritt} von ${schritte.length}`"
      class="mb-0 flex list-none gap-2 pl-0 text-[13px] leading-[18px]"
    >
      <li
        v-for="(name, index) in schritte"
        :key="name"
        class="flex flex-1 flex-col gap-2"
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
      class="link mt-[13px] self-center text-[13px]"
      @click="emit('zurueck')"
    >
      {{ zurueck }}
    </button>
  </LoginLayout>
</template>
