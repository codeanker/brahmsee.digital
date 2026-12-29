<script setup lang="ts">
defineProps<{
  active?: boolean
}>()
</script>

<template>
  <div class="h-0.5 w-full overflow-hidden">
    <div
      v-if="active"
      class="size-full origin-left-right bg-primary-700 animate-progress"
    />
  </div>
</template>
