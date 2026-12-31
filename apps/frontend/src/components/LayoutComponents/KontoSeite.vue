<script setup lang="ts">
import { useAssets } from '@/composables/useAssets'
import DarkModeSwitch from '../DarkModeSwitch.vue'

defineProps<{
  /** Ohne Überschrift bringt der Inhalt seine eigene mit */
  title?: string
  description?: string
  /** Nur Überschrift und Inhalt auf dem Smartphone, ohne Logo */
  mobilOhneLogo?: boolean
  breit?: boolean
  logoGross?: boolean
  ohneName?: boolean
}>()

const { logo, appname } = useAssets()
const version = `${import.meta.env.VITE_APP_VERSION || 'unknown'}-${import.meta.env.VITE_APP_COMMIT_HASH || 'unknown'}`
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
      :class="[breit ? 'max-w-[560px]' : 'max-w-[480px]', { 'max-sm:justify-start': mobilOhneLogo, 'max-sm:pt-6': mobilOhneLogo && !$slots.oben }]"
    >
      <div
        class="flex flex-col items-center gap-3"
        :class="{ 'max-sm:hidden': mobilOhneLogo }"
      >
        <img
          :src="logo"
          alt=""
          :class="logoGross ? 'size-[120px]' : ohneName ? 'size-[104px]' : 'size-24'"
        />
        <span
          v-if="!ohneName"
          class="font-light leading-tight tracking-tight text-primary-700 dark:text-primary-500"
          :class="logoGross ? 'text-[40px]' : 'text-[34px]'"
          >{{ appname }}</span
        >
      </div>
      <slot name="oben" />
      <div
        v-if="title"
        class="flex flex-col gap-1.5"
        :class="mobilOhneLogo ? 'sm:text-center' : 'text-center'"
      >
        <h1
          class="mb-0 font-semibold"
          :class="mobilOhneLogo ? 'text-[27px] leading-9 sm:text-[22px] sm:leading-[30px]' : 'text-[22px] leading-[30px]'"
        >
          {{ title }}
        </h1>
        <p
          v-if="description || $slots.description"
          class="mb-0 text-slate-600 dark:text-gray-400"
          :class="mobilOhneLogo ? 'sm:text-balance' : 'text-balance'"
        >
          <slot name="description">{{ description }}</slot>
        </p>
      </div>
      <slot />
    </main>
    <footer class="flex flex-wrap justify-center gap-x-5 gap-y-1 text-[14px]">
      <RouterLink
        :to="{ name: 'Impressum' }"
        class="link"
        >Impressum</RouterLink
      >
      <RouterLink
        :to="{ name: 'Datenschutz' }"
        class="link"
        >Datenschutz</RouterLink
      >
      <a
        href="https://codeanker.de"
        target="_blank"
        rel="noopener noreferrer"
        class="text-slate-600 dark:text-gray-400"
        :title="`Version ${version}`"
        >Supported by CODEANKER</a
      >
    </footer>
  </div>
</template>
