<script setup lang="ts">
import { ArrowDownTrayIcon } from '@heroicons/vue/24/outline'
import { useAsyncState } from '@vueuse/core'

import { apiClient } from '@/api'
import Loading from '@/components/UIComponents/Loading.vue'

const props = defineProps<{
  fileId: string
  /** Name der Datei für Screenreader */
  name: string
}>()

const { state: link } = useAsyncState(async () => {
  return await apiClient.file.fileGetUrl.query({ id: props.fileId })
}, null)
</script>

<template>
  <Loading
    v-if="!link"
    color="primary"
  />
  <a
    v-else
    :href="link"
    download
    target="_blank"
    rel="noopener noreferrer"
    :aria-label="`${name} herunterladen`"
    class="inline-flex rounded-lg border border-gray-200 dark:border-gray-700 p-2 hover:bg-gray-50 dark:hover:bg-gray-800"
  >
    <ArrowDownTrayIcon class="size-5" />
  </a>
</template>
