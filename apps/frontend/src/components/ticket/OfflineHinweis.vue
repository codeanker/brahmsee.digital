<script setup lang="ts">
import { CloudArrowDownIcon } from '@heroicons/vue/24/outline'

import { offlineStand } from '@/composables/offlineKopie'
import { wann } from '@/helpers/wann'
</script>

<template>
  <p
    v-if="offlineStand"
    role="status"
    class="mb-4 flex items-center gap-2.5 rounded-xl bg-yellow-50 px-4 py-3 text-yellow-900 dark:bg-yellow-950 dark:text-yellow-200 print:hidden"
  >
    <CloudArrowDownIcon
      class="size-5 shrink-0"
      aria-hidden="true"
    />
    Kein Netz. Du siehst den Stand auf diesem Gerät: {{ wann(offlineStand) }} Uhr.
  </p>
</template>
