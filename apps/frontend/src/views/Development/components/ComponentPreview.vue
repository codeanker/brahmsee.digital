<script setup lang="ts">
import Card from '@/components/UIComponents/Card.vue'

/** Karte mit einer Komponente und ihren Varianten */
defineProps<{
  /** Name der Komponente, mehrere mit Komma */
  name: string
  description: string
  /** Props, mit denen sich die Varianten unterscheiden */
  props?: string
  /** Nimmt die ganze Zeile ein */
  breit?: boolean
}>()
</script>

<template>
  <Card
    :title="name"
    :description="description"
    class="min-w-0"
    :class="{ 'xl:col-span-2': breit }"
  >
    <div class="flex min-w-0 flex-col items-start gap-4 [&>*]:max-w-full">
      <slot />
    </div>
    <code
      v-if="props"
      class="mt-4 block border-t border-gray-200 pt-3 text-sm text-gray-600 [overflow-wrap:anywhere] dark:border-gray-700 dark:text-gray-400"
      >{{ props }}</code
    >
  </Card>
</template>
