<script setup lang="ts">
import { useTemplateRef } from 'vue'

import type { GrundZeichnung } from './gestaltung'
import { useZeichnung } from './zeichnungLaden'

const { zeichnung } = defineProps<{ zeichnung: GrundZeichnung }>()

const dateien = import.meta.glob<string>('@/assets/zeichnungen/rund-*.svg', { query: '?raw', import: 'default' })
const namen: Record<GrundZeichnung, string> = {
  ZELT: 'zelt',
  SEE: 'see',
  RETTUNGSRING: 'ring',
  LEUCHTTURM: 'turm',
  LAGERFEUER: 'feuer',
  HAUS: 'haus',
  GRUPPE: 'gruppe',
  MUSIK: 'musik',
  LERNEN: 'tafel',
  ESSEN: 'essen',
  GEPAECK: 'ruck',
  BUS: 'bus',
}

useZeichnung(useTemplateRef<HTMLElement>('flaeche'), () => dateien[`/src/assets/zeichnungen/rund-${namen[zeichnung]}.svg`])
</script>

<template>
  <span
    ref="flaeche"
    aria-hidden="true"
    class="block shrink-0 overflow-hidden rounded-full bg-fw-himmel-unten [&>svg]:block [&>svg]:size-full"
  />
</template>
