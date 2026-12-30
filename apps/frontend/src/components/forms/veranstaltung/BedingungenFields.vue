<script setup lang="ts">
import BasicEditor from '@/components/BasicInputs/BasicEditor.vue'
import type { VeranstaltungForm } from './veranstaltungForm'

const form = defineModel<VeranstaltungForm>({ required: true })

const texte = [
  {
    feld: 'teilnahmeBedingungenPublic',
    title: 'Öffentliche Teilnahmebedingungen',
    description: 'Stehen im Anmeldeformular. Teilnehmende müssen zustimmen.',
  },
  {
    feld: 'teilnahmeBedingungen',
    title: 'Interne Teilnahmebedingungen',
    description: 'Sehen nur die Gliederungen.',
  },
  {
    feld: 'datenschutz',
    title: 'Datenschutz',
    description: 'Verlinkt auf jeder Marketingseite und im Anmeldeformular.',
  },
] as const
</script>

<template>
  <section
    v-for="{ feld, title, description } in texte"
    :key="feld"
    class="card"
  >
    <h2 class="mb-0 text-base font-semibold">{{ title }}</h2>
    <p class="mb-2 text-gray-500 dark:text-gray-400">{{ description }}</p>
    <BasicEditor
      v-model="form[feld]"
      :name="title"
      :aria-label="title"
    />
  </section>
</template>
