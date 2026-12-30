<script setup lang="ts">
import { DocumentTextIcon } from '@heroicons/vue/24/outline'
import { useQuery } from '@tanstack/vue-query'

import { apiClient } from '@/api'
import Button from '@/components/UIComponents/Button.vue'

const props = defineProps<{
  fileId: string
  text: string
  /** Name des Dokuments für Screenreader, wenn er nicht im Text steht */
  name?: string
  /** Auf dem Smartphone nur das Symbol zeigen */
  kompakt?: boolean
}>()

// Die Adresse gilt eine Stunde und muss vor dem Klick da sein, sonst blockiert der Browser den neuen Tab
const { data: url } = useQuery({
  queryKey: ['file', 'url', props.fileId],
  queryFn: () => apiClient.file.fileGetUrl.query({ id: props.fileId }),
  staleTime: 30 * 60 * 1000,
  refetchInterval: 30 * 60 * 1000,
})
</script>

<template>
  <Button
    color="outline"
    class="inline-flex shrink-0 items-center"
    :href="url ?? undefined"
    :disabled="!url"
    :aria-label="name ? `${name}: ${text}` : undefined"
  >
    <DocumentTextIcon class="size-[18px]" />
    <span :class="{ 'max-lg:hidden': kompakt }">{{ text }}</span>
  </Button>
</template>
