<script setup lang="ts">
import { belegungInProzent } from '@/helpers/belegung'

defineProps<{
  belegt: number
  plaetze: number
  /** Lässt die Zahlen hinter dem Balken weg */
  ohneText?: boolean
  /** Mehr Personen als Plätze, auch wenn das nur einen einzelnen Raum betrifft */
  zuViel?: boolean
  /** Was der Balken zählt, für Screenreader */
  label?: string
}>()
</script>

<template>
  <div class="flex items-center gap-3">
    <div
      class="h-2 min-w-20 grow rounded-full bg-gray-200 dark:bg-gray-700"
      role="progressbar"
      :aria-label="label ?? 'Belegung'"
      :aria-valuenow="belegt"
      aria-valuemin="0"
      :aria-valuemax="plaetze"
    >
      <div
        class="h-full rounded-full"
        :class="zuViel ? 'bg-red-700 dark:bg-red-500' : 'bg-primary-600'"
        :style="{ width: `${Math.min(belegungInProzent(belegt, plaetze), 100)}%` }"
      />
    </div>
    <span
      v-if="!ohneText"
      class="whitespace-nowrap"
      >{{ belegt }} / {{ plaetze }}</span>
  </div>
</template>
