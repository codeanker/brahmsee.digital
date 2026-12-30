<script setup lang="ts">
import { essgewohnheitIcons, type Essgewohnheit } from '@/components/forms/person/essgewohnheitIcons'

defineProps<{ art: Essgewohnheit; name?: string }>()
</script>

<template>
  <img
    :src="essgewohnheitIcons[art]"
    :alt="name ?? ''"
    :title="name"
    class="inline-block size-5 shrink-0 dark:invert print:invert-0"
  />
</template>
