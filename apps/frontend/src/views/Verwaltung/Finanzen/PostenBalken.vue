<script setup lang="ts">
import { formatCent } from '@codeanker/helpers'

import BelegungsBalken from '@/components/UIComponents/BelegungsBalken.vue'

/** Wie viel eines Postens verbraucht wäre, sobald der Betrag gebucht ist */
defineProps<{ name: string; gebucht: number; plan: number }>()
</script>

<template>
  <div>
    <div class="mb-2 flex justify-between gap-3">
      <span>{{ name }}</span>
      <span class="whitespace-nowrap">
        <strong
          class="font-semibold"
          :class="{ 'text-red-700 dark:text-red-400': gebucht > plan }"
          >{{ formatCent(gebucht) }}</strong
        >
        von {{ formatCent(plan, { ganz: true }) }}
      </span>
    </div>
    <BelegungsBalken
      :belegt="gebucht"
      :plaetze="plan"
      :zu-viel="gebucht > plan"
      :label="`${name}, verbraucht vom Plan`"
      ohne-text
    />
  </div>
</template>
