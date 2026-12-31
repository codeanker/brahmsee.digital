<script setup lang="ts">
import { create } from 'qrcode'
import { computed } from 'vue'

const { inhalt } = defineProps<{ inhalt: string; label: string }>()

const code = computed(() => {
  const { size, data } = create(inhalt).modules
  const punkte = Array.from(data, (dunkel, index) => (dunkel ? `M${index % size} ${Math.floor(index / size)}h1v1h-1z` : ''))
  return { size, pfad: punkte.join('') }
})
</script>

<template>
  <!-- Bleibt auch in der dunklen Ansicht schwarz auf weiß, sonst erkennen ihn manche Apps nicht -->
  <svg
    role="img"
    :aria-label="label"
    :viewBox="`-2 -2 ${code.size + 4} ${code.size + 4}`"
    shape-rendering="crispEdges"
    class="size-[164px] shrink-0 rounded-[10px] border border-gray-200 bg-white text-primary-950"
  >
    <path
      :d="code.pfad"
      fill="currentColor"
    />
  </svg>
</template>
