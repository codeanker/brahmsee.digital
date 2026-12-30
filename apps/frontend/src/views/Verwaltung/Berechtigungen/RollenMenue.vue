<script setup lang="ts">
import { computed } from 'vue'

import Card from '@/components/UIComponents/Card.vue'
import { stufeVon, type BereichKey } from '@codeanker/api'

/** Zeigt, welche Menüpunkte jemand mit diesen Rechten sieht */
const { rechte, geltung } = defineProps<{
  rechte: readonly string[]
  geltung: 'VERANSTALTUNG' | 'GLIEDERUNG' | 'PLATTFORM'
}>()

const inVeranstaltung: { name: string; bereiche: BereichKey[] }[] = [
  { name: 'Anmeldungen', bereiche: ['anmeldungen'] },
  { name: 'Crew', bereiche: ['crew'] },
  { name: 'Ausschreibungen', bereiche: ['ausschreibungen'] },
  { name: 'Programm', bereiche: ['programm'] },
  { name: 'Unterbringung', bereiche: ['unterbringung'] },
  { name: 'Verpflegung', bereiche: ['verpflegung'] },
  { name: 'T-Shirts', bereiche: ['tshirts'] },
  { name: 'Anwesenheit', bereiche: ['anwesenheit'] },
  { name: 'E-Mails', bereiche: ['emails'] },
  { name: 'Finanzen', bereiche: ['finanzen', 'kiosk'] },
  { name: 'Listen & Exporte', bereiche: ['exporte'] },
  { name: 'Einstellungen', bereiche: ['einstellungen'] },
]
const inVerwaltung: typeof inVeranstaltung = [
  { name: 'Personen', bereiche: ['personen'] },
  { name: 'Gliederungen', bereiche: ['stammdaten'] },
  { name: 'Orte', bereiche: ['stammdaten'] },
  { name: 'Zelte', bereiche: ['stammdaten'] },
  { name: 'Accounts', bereiche: ['accounts'] },
  { name: 'Berechtigungen', bereiche: ['accounts'] },
  { name: 'Aktivität', bereiche: ['aktivitaet'] },
]

const punkte = computed(() =>
  [...inVeranstaltung, ...(geltung === 'PLATTFORM' ? inVerwaltung : [])].flatMap(({ name, bereiche }) => {
    const stufen = bereiche.map((bereich) => stufeVon(rechte, bereich))
    if (stufen.includes('bearbeiten')) return [{ name, stufe: 'bearbeiten' }]
    return stufen.includes('ansehen') ? [{ name, stufe: 'ansehen' }] : []
  })
)
</script>

<template>
  <Card
    title="Menü mit dieser Rolle"
    description="Bereiche ohne Zugriff erscheinen nicht."
  >
    <ul class="flex flex-col border-l-2 border-primary-200 dark:border-primary-800">
      <li class="px-2.5 py-[5px] font-medium">Übersicht</li>
      <li
        v-for="{ name, stufe } in punkte"
        :key="name"
        class="flex justify-between gap-3 py-[5px] pl-2.5"
      >
        <span class="font-medium">{{ name }}</span>
        <span class="text-slate-600 dark:text-gray-400">{{ stufe }}</span>
      </li>
    </ul>
  </Card>
</template>
