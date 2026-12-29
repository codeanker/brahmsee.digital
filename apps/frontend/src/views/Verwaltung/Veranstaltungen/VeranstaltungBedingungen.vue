<script setup lang="ts">
import { computed } from 'vue'

import Button from '@/components/UIComponents/Button.vue'
import { useAktiveVeranstaltung } from '@/composables/useAktiveVeranstaltung'

const { veranstaltung } = useAktiveVeranstaltung()

const texte = computed(() => [
  {
    title: 'Öffentliche Teilnahmebedingungen',
    description: 'Stehen im Anmeldeformular. Teilnehmende müssen zustimmen.',
    content: veranstaltung.value?.teilnahmeBedingungenPublic,
  },
  {
    title: 'Interne Teilnahmebedingungen',
    description: 'Sehen nur die Gliederungen.',
    content: veranstaltung.value?.teilnahmeBedingungen,
  },
  {
    title: 'Datenschutz',
    description: 'Verlinkt auf der öffentlichen Seite und im Anmeldeformular.',
    content: veranstaltung.value?.datenschutz,
  },
])
</script>

<template>
  <div
    v-if="veranstaltung"
    class="flex flex-col gap-4 max-w-4xl"
  >
    <section
      v-for="text in texte"
      :key="text.title"
      class="rounded-xl border border-gray-200 dark:border-gray-700 p-6"
    >
      <h2 class="text-lg font-semibold mb-0">{{ text.title }}</h2>
      <p class="text-gray-500 dark:text-gray-400 mb-4">{{ text.description }}</p>
      <!-- eslint-disable vue/no-v-html -->
      <div
        v-if="text.content"
        class="prose dark:prose-invert"
        v-html="text.content"
      />
      <!-- eslint-enable vue/no-v-html -->
      <p
        v-else
        class="mb-0"
      >
        Noch kein Text hinterlegt
      </p>
    </section>
    <div>
      <Button
        color="secondary"
        class="inline-block"
        :to="{ name: 'VerwaltungVeranstaltungEdit' }"
      >
        Texte bearbeiten
      </Button>
    </div>
  </div>
</template>
