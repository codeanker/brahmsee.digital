<script setup lang="ts">
import DarkModeSwitch from '@/components/DarkModeSwitch.vue'
import KontoFuss from '@/components/LayoutComponents/KontoFuss.vue'
import { useAssets } from '@/composables/useAssets'

/**
 * Rahmen für den Login und den zweiten Faktor: Kopf, darunter ein Formular von 377px Breite.
 * Höhen und Abstände folgen der Fibonacci-Reihe: 8 im Feld, 13 zwischen Feldern, 21 zwischen Blöcken,
 * 34 vor und nach dem Hauptknopf.
 */
defineProps<{ title: string; description?: string }>()

const { logo, appname } = useAssets()
</script>

<template>
  <div
    class="relative flex min-h-svh flex-col items-center justify-between gap-[34px] bg-white px-[21px] pb-[21px] pt-[34px] text-[14px] leading-[21px] text-primary-950 dark:bg-dark-primary dark:text-gray-200"
  >
    <div class="absolute right-[21px] top-[21px]">
      <DarkModeSwitch />
    </div>
    <main class="login-formular flex w-full grow flex-col justify-center gap-[21px] sm:max-w-[377px]">
      <div class="flex flex-col items-center gap-[13px]">
        <img
          :src="logo"
          alt=""
          class="size-[89px]"
        />
        <span class="text-[34px] font-light leading-[34px] tracking-[-0.02em] text-primary-700 dark:text-primary-500">{{
          appname
        }}</span>
      </div>
      <div class="text-center">
        <h1 class="mb-0 text-[21px] font-[650] leading-[34px]">{{ title }}</h1>
        <!-- Etwas enger, sonst bricht „Für alle, die Veranstaltungen …“ je nach Betriebssystem um -->
        <p
          v-if="description || $slots.description"
          class="mb-0 text-balance text-[13px] leading-[21px] tracking-[-0.015em] text-slate-600 dark:text-gray-400"
        >
          <slot name="description">{{ description }}</slot>
        </p>
      </div>
      <slot />
    </main>
    <KontoFuss class="gap-x-[21px] gap-y-2 text-[13px]" />
  </div>
</template>

<style lang="scss" scoped>
/* Felder und Knöpfe sind hier niedriger als sonst, auf dem Smartphone höher */
.login-formular {
  --hoehe: 55px;

  :deep(.knopf-gross),
  :deep(input:is([type='text'], [type='email'], [type='password']):not([data-ziffer])) {
    height: var(--hoehe) !important;
    padding-block: 0 !important;
    font-size: 14px !important;
  }

  :deep(.knopf-gross) {
    display: flex !important;
    align-items: center;
  }

  :deep(label[for]) {
    margin-bottom: 8px !important;

    /* Hier ist jedes Feld Pflicht */
    > span {
      display: none;
    }
  }

  :deep(.passwort-zeigen) {
    display: block;
    height: var(--hoehe);
    padding-block: 0 !important;

    svg {
      width: 18px !important;
      height: 18px !important;
      stroke: theme('colors.slate.600') !important;
    }
  }
}

:global(.dark .login-formular .passwort-zeigen svg) {
  stroke: theme('colors.slate.400') !important;
}

@media (min-width: 640px) {
  .login-formular {
    --hoehe: 34px;
  }
}
</style>
