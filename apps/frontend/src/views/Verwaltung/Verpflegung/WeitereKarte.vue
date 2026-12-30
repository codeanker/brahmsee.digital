<script setup lang="ts">
import Card from '@/components/UIComponents/Card.vue'
import DatenListe from '@/components/UIComponents/DatenListe.vue'
import { mehrzahl } from '@/helpers/mehrzahl'

defineProps<{ weitere: { name: string; personen: number }[] }>()
</script>

<template>
  <Card title="Weitere Unverträglichkeiten">
    <DatenListe
      v-if="weitere.length > 0"
      :daten="weitere.map(({ name, personen }) => ({ name, wert: mehrzahl(personen, 'Person', 'Personen') }))"
    />
    <p
      v-else
      class="mb-0"
    >
      Niemand hat etwas anderes angegeben.
    </p>
  </Card>
</template>
