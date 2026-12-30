<script setup lang="ts">
import { computed } from 'vue'

import DruckSeite from '@/components/UIComponents/DruckSeite.vue'
import { EssgewohnheitMapping } from '@codeanker/api'
import { angabenVon, type Verpflegung } from './rechnen'
import { useUnvertraeglichkeiten } from './useUnvertraeglichkeiten'

/** Die gefilterte Liste auf Papier */
const { verpflegung } = defineProps<{ verpflegung: Verpflegung }>()
const { treffer, beschreibung } = useUnvertraeglichkeiten(computed(() => verpflegung))
const ort = (id: string | null) => verpflegung.orte.find((ort) => ort.id === id)?.name
</script>

<template>
  <DruckSeite
    titel="Unverträglichkeiten"
    :untertitel="[verpflegung.veranstaltung.name, beschreibung].filter(Boolean).join(': ')"
    quer
  >
    <table class="w-full text-[9pt] [&_td]:px-1.5 [&_td]:py-1.5 [&_td]:align-top [&_th]:px-1.5 [&_th]:py-1.5 [&_th]:text-left">
      <thead>
        <tr class="border-b border-black">
          <th>Name</th>
          <th>Alter</th>
          <th>Gliederung</th>
          <th>Ernährung</th>
          <th>Unverträglichkeit</th>
          <th>Hinweis</th>
          <th>Essensort</th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="person in treffer"
          :key="person.id"
          class="break-inside-avoid border-b border-slate-300"
        >
          <th class="font-semibold">{{ person.name }}</th>
          <td>{{ person.alter }}</td>
          <td>{{ person.gruppe }}</td>
          <td>{{ EssgewohnheitMapping[person.essgewohnheit].human }}</td>
          <td class="font-semibold">{{ angabenVon(person).join(', ') }}</td>
          <td>{{ person.hinweis }}</td>
          <td>{{ ort(person.essensortId) }}</td>
        </tr>
      </tbody>
    </table>
    <p
      v-if="treffer.length === 0"
      class="mt-4"
    >
      Niemand passt zu dieser Auswahl.
    </p>
  </DruckSeite>
</template>
