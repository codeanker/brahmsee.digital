<script setup lang="ts">
import { DocumentDuplicateIcon } from '@heroicons/vue/24/outline'
import { toast } from 'vue-sonner'

const props = defineProps<{
  /** Beschreibt für Screenreader, welcher Link hier steht */
  label: string
  url: string
}>()

async function copy() {
  await navigator.clipboard.writeText(props.url)
  toast.success('Link in Zwischenablage kopiert')
}
</script>

<template>
  <div class="flex">
    <input
      type="text"
      class="min-w-0 grow rounded-r-none"
      readonly
      :aria-label="label"
      :value="url"
      @focus="($event.target as HTMLInputElement).select()"
    />
    <button
      type="button"
      class="shrink-0 rounded-r-lg bg-primary-200 px-3 text-primary-800 hover:bg-primary-300"
      :aria-label="`${label} kopieren`"
      title="Link kopieren"
      @click="copy"
    >
      <DocumentDuplicateIcon class="size-5" />
    </button>
  </div>
</template>
