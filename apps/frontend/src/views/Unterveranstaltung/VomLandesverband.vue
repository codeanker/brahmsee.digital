<script setup lang="ts">
import { LockClosedIcon } from '@heroicons/vue/24/outline'
import { computed } from 'vue'

import Card from '@/components/UIComponents/Card.vue'
import DatenListe from '@/components/UIComponents/DatenListe.vue'
import { formatZeitraum } from '@/helpers/formatZeitraum'

const { veranstaltung, mitName } = defineProps<{
  veranstaltung: { name: string; beginn: Date; ende: Date; ort: { name: string } | null; zielgruppe: string | null }
  mitName?: boolean
}>()

const daten = computed(() => [
  ...(mitName ? [{ name: 'Hauptveranstaltung', wert: veranstaltung.name }] : []),
  { name: 'Zeitraum', wert: formatZeitraum(veranstaltung.beginn, veranstaltung.ende) },
  { name: 'Ort', wert: veranstaltung.ort?.name ?? 'Steht noch nicht fest' },
  ...(veranstaltung.zielgruppe ? [{ name: 'Zielgruppe', wert: veranstaltung.zielgruppe }] : []),
])
</script>

<template>
  <Card
    title="Vom Landesverband übernommen"
    :description="mitName ? 'Ändert der Landesverband etwas, steht es auch bei euch richtig' : undefined"
  >
    <template #aside>
      <LockClosedIcon
        class="size-5 shrink-0 text-slate-600 dark:text-gray-400"
        aria-hidden="true"
      />
    </template>
    <DatenListe :daten="daten" />
  </Card>
</template>
