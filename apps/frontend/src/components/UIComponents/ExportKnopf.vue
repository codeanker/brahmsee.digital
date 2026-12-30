<script setup lang="ts">
import { ArrowDownTrayIcon } from '@heroicons/vue/24/outline'

defineProps<{ href: string }>()
</script>

<template>
  <a
    :href="href"
    download
    class="flex items-center space-x-2 rounded-lg bg-primary-200 px-4 py-[9px] text-base font-medium leading-5 text-primary-800 transition hover:bg-primary-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-700 focus-visible:ring-offset-2"
  >
    <ArrowDownTrayIcon class="size-5" />
    <span><slot>Als Excel</slot></span>
  </a>
</template>
