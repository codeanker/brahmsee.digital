<script setup lang="ts">
import { useElementSize } from '@vueuse/core'
import { computed, useTemplateRef } from 'vue'

import { useBildschirm } from '@/composables/useBildschirm'
import type { Marketing } from './marketing'
import MarketingSeite from './MarketingSeite.vue'

const { ansicht } = defineProps<{
  seite: Marketing
  /** Ohne Angabe die Ansicht, die zum Bildschirm passt */
  ansicht?: 'desktop' | 'smartphone'
}>()
const { istSmartphone, istTablet } = useBildschirm()
const breite = computed(() => {
  const schmal = ansicht ? ansicht === 'smartphone' : istSmartphone.value || istTablet.value
  return schmal ? 390 : 1440
})
const { width } = useElementSize(useTemplateRef<HTMLElement>('rahmen'))
const { height } = useElementSize(useTemplateRef<HTMLElement>('inhalt'))
const faktor = computed(() => width.value / breite.value)
</script>

<template>
  <!-- Nur zum Ansehen: Links und Knöpfe der Seite sind hier ohne Funktion -->
  <div
    ref="rahmen"
    class="relative mx-auto overflow-hidden rounded-xl border border-gray-200 bg-white dark:border-gray-700 dark:bg-dark-primary"
    :style="{ height: `${height * faktor}px`, maxWidth: breite === 390 ? '390px' : undefined }"
    inert
  >
    <div
      ref="inhalt"
      class="absolute left-0 top-0 origin-top-left"
      :style="{ width: `${breite}px`, transform: `scale(${faktor})` }"
    >
      <MarketingSeite :seite="seite" />
    </div>
  </div>
</template>
