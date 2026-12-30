<script setup lang="ts">
import { essgewohnheitIcons, type Essgewohnheit } from '@/components/forms/person/essgewohnheitIcons'

withDefaults(defineProps<{ art: Essgewohnheit; name?: string; groesse?: string }>(), { name: undefined, groesse: 'size-5' })
</script>

<template>
  <img
    :src="essgewohnheitIcons[art]"
    :alt="name ?? ''"
    :title="name"
    class="inline-block shrink-0 dark:invert print:invert-0"
    :class="groesse"
  />
</template>
