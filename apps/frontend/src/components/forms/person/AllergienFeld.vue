<script setup lang="ts">
import { ref, watch } from 'vue'

import BasicInput from '@/components/BasicInputs/BasicInput.vue'

defineProps<{ label: string }>()
const model = defineModel<string[]>({ required: true })

const alsListe = (text: string) => [
  ...new Set(
    text
      .split(',')
      .map((eintrag) => eintrag.trim())
      .filter(Boolean)
  ),
]

const text = ref('')
// Der getippte Text bleibt stehen, solange er zur Liste passt. Nach dem Verwerfen zeigt das Feld wieder den alten Stand.
watch(
  model,
  (liste) => {
    if (liste.join() !== alsListe(text.value).join()) text.value = liste.join(', ')
  },
  { immediate: true }
)

function setze(neu = '') {
  text.value = neu
  model.value = alsListe(neu)
}
</script>

<template>
  <BasicInput
    :model-value="text"
    :label="label"
    placeholder="zum Beispiel Nüsse, Erdbeeren"
    @update:model-value="setze"
  />
</template>
