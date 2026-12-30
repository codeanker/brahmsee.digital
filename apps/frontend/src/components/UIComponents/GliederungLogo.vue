<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{
  name: string
  /** Im Kopf der Marketingseite */
  gross?: boolean
}>()

const formattedName = computed(() => {
  return props.name
    .split(' ')
    .map((word) => (word === 'Ortsgruppe' || word === 'e.V.' ? ' ' : word))
    .join(' ')
})
</script>

<template>
  <div
class="flex items-center space-x-3"
    :class="gross ? 'h-[42px] lg:h-14' : 'h-[42px] lg:h-12'">
    <img
      src="@/assets/images/dlrg-jugend-vollfarbe.svg"
      class="h-full"
      alt=""
    />
    <div class="h-3/4 border-r-2 border-black dark:border-gray-200 rounded-full" />
    <div
class="text-black dark:text-gray-200 flex flex-col whitespace-nowrap mulish"
      :class="gross ? 'text-[16px] leading-5 lg:text-[21px] lg:leading-[26px]' : 'text-[16px] leading-5 lg:text-[19px] lg:leading-[22px]'">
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
