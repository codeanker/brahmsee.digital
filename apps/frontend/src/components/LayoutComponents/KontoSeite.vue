<script setup lang="ts">
import { useAssets } from '@/composables/useAssets'
import DarkModeSwitch from '../DarkModeSwitch.vue'
import KontoFuss from './KontoFuss.vue'

defineProps<{
  /** Ohne Überschrift bringt der Inhalt seine eigene mit */
  title?: string
  description?: string
  breit?: boolean
  ohneName?: boolean
}>()

const { logo, appname } = useAssets()
</script>

<template>
  <!-- Seiten rund um Login und Konto: Logo, Überschrift, ein Formular -->
  <div
    class="relative flex min-h-svh flex-col items-center justify-between gap-7 bg-white px-5 pb-7 pt-10 text-[16px] leading-6 text-primary-950 dark:bg-dark-primary dark:text-gray-200 sm:px-6"
  >
    <div class="absolute right-5 top-5">
      <DarkModeSwitch />
    </div>
    <main
      class="flex w-full grow flex-col justify-center gap-[22px]"
      :class="breit ? 'max-w-[560px]' : 'max-w-[480px]'"
    >
      <div class="flex flex-col items-center gap-3">
        <img
          :src="logo"
          alt=""
          :class="ohneName ? 'size-[104px]' : 'size-24'"
        />
        <span
          v-if="!ohneName"
          class="text-[34px] font-light leading-tight tracking-tight text-primary-700 dark:text-primary-500"
          >{{ appname }}</span
        >
      </div>
      <div
        v-if="title"
        class="flex flex-col gap-1.5 text-center"
      >
        <h1 class="mb-0 text-[22px] font-semibold leading-[30px]">{{ title }}</h1>
        <p
          v-if="description || $slots.description"
          class="mb-0 text-balance text-slate-600 dark:text-gray-400"
        >
          <slot name="description">{{ description }}</slot>
        </p>
      </div>
      <slot />
    </main>
    <KontoFuss class="gap-x-5 gap-y-1 text-[14px]" />
  </div>
</template>
