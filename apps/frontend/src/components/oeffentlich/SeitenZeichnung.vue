<script setup lang="ts">
import { useElementSize } from '@vueuse/core'
import { computed, useTemplateRef } from 'vue'

import type { Zeichnung } from './gestaltung'
import { useZeichnung } from './zeichnungLaden'

const { motiv } = defineProps<{
  /** Wolken stehen oben, der Streifen mit Wiese unten hinter einer Karte */
  motiv: Zeichnung | 'WOLKEN' | 'STREIFEN'
}>()

const dateien = import.meta.glob<string>('@/assets/zeichnungen/*-{breit,schmal}.svg', {
  query: '?raw',
  import: 'default',
})

const flaeche = useTemplateRef<HTMLElement>('flaeche')
const { width } = useElementSize(flaeche)
/**
 * Smartphones haben eine eigene Anordnung, geladen wird nur eine von beiden. Auf breiteren Flächen würde die schmale
 * Fassung so weit wachsen, dass sie hinter den Titel reicht. Bei den Wolken macht das nichts.
 */
const grenze = computed(() => (motiv === 'WOLKEN' ? 768 : 440))
const format = computed(() => (width.value === 0 ? undefined : width.value < grenze.value ? 'schmal' : 'breit'))

useZeichnung(
  flaeche,
  () => format.value && dateien[`/src/assets/zeichnungen/${motiv.toLowerCase()}-${format.value}.svg`]
)
</script>

<template>
  <!-- Die Höhe legt die Seite fest. Bis 2880 px Breite bleibt die Zeichnung gleich groß, daneben kommt Landschaft dazu. -->
  <div
    ref="flaeche"
    aria-hidden="true"
    class="pointer-events-none absolute inset-x-0 [&>svg]:block [&>svg]:size-full [&>svg]:overflow-visible"
    :data-motiv="motiv"
  />
</template>
