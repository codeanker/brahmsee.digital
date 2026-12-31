<script setup lang="ts">
import { ArrowLeftIcon } from '@heroicons/vue/24/outline'

import { useSeitenkopf } from '@/composables/useRouteTitle'

/** Kopf einer Seite, die auf dem Smartphone ohne untere Leiste auskommt, mit dem Weg zurück */
defineProps<{ titel: string; text?: string; zurueck: string }>()
const emit = defineEmits<{ zurueck: [] }>()

useSeitenkopf()
</script>

<template>
  <div class="flex items-start gap-3 md:hidden">
    <button
      type="button"
      class="-ml-2 flex size-11 shrink-0 items-center justify-center rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-700"
      :aria-label="zurueck"
      @click="emit('zurueck')"
    >
      <ArrowLeftIcon class="size-6" />
    </button>
    <div class="min-w-0 pt-1">
      <h1 class="mb-0 text-2xl font-bold tracking-tight">{{ titel }}</h1>
      <p
        v-if="text"
        class="mb-0 text-slate-600 dark:text-gray-400"
      >
        {{ text }}
      </p>
    </div>
  </div>
</template>
