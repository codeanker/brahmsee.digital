<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{
  name: string
}>()

const formattedName = computed(() => {
  return props.name
    .split(' ')
    .map((word) => (word === 'Ortsgruppe' || word === 'e.V.' ? ' ' : word))
    .join(' ')
})
</script>

<template>
  <div class="flex items-center h-12 space-x-3">
    <img
      src="@/assets/images/dlrg-jugend-vollfarbe.svg"
      class="h-full"
      alt=""
    />
    <div class="h-3/4 border-r-2 border-black dark:border-gray-200 rounded-full" />
    <div class="text-black dark:text-gray-200 text-[19px] flex flex-col leading-[22px] mulish">
      <div>DLRG-Jugend</div>
      <div>{{ formattedName }}</div>
    </div>
  </div>
</template>

<style scoped>
.mulish {
  font-family: 'Mulish', sans-serif;
}
</style>
