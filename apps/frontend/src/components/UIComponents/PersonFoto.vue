<script setup lang="ts">
import { useQuery } from '@tanstack/vue-query'
import { computed } from 'vue'

import { apiClient } from '@/api'

const { photoId, personId, name } = defineProps<{
  photoId?: string | null
  personId: string
  name: string
}>()

const { data: url } = useQuery({
  queryKey: ['personFoto', computed(() => photoId)],
  queryFn: () => apiClient.file.fileGetUrl.query({ id: photoId!, personId }),
  enabled: computed(() => !!photoId),
  staleTime: 5 * 60 * 1000,
})
</script>

<template>
  <div
    class="flex h-24 w-[76px] shrink-0 items-center justify-center overflow-hidden rounded-lg bg-slate-100 text-sm text-slate-600 dark:bg-slate-800 dark:text-gray-400"
  >
    <img
      v-if="photoId && url"
      :src="url"
      :alt="`Foto von ${name}`"
      class="size-full object-cover"
    />
    <template v-else>Foto</template>
  </div>
</template>
