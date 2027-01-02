<script setup lang="ts">
import { PencilSquareIcon } from '@heroicons/vue/24/outline'

defineProps<{
  title: string
  description?: string
  /** Zeigt den Stift und beschreibt ihn für Screenreader */
  editLabel?: string
}>()

const emit = defineEmits<{ edit: [] }>()
</script>

<template>
  <section
    class="card"
    :aria-label="title"
  >
    <div class="flex items-start justify-between gap-3 mb-4">
      <div>
        <h2 class="text-lg font-semibold mb-0">{{ title }}</h2>
        <p
          v-if="description"
          class="text-gray-600 dark:text-gray-400 mb-0"
        >
          {{ description }}
        </p>
      </div>
      <slot name="aside" />
      <button
        v-if="editLabel"
        type="button"
        class="text-gray-600 hover:text-primary-700 dark:text-gray-400"
        :aria-label="editLabel"
        :title="editLabel"
        @click="emit('edit')"
      >
        <PencilSquareIcon class="size-5" />
      </button>
    </div>
    <slot />
  </section>
</template>
