<script setup lang="ts">
import GliederungLogo from '@/components/UIComponents/GliederungLogo.vue'

defineProps<{
  gliederung?: string
  /** Auf dem Smartphone bringt der Inhalt seinen eigenen Kopf mit */
  mobilOhneKopf?: boolean
}>()
</script>

<template>
  <!-- Öffentliche Seiten einer Gliederung: feines Raster im Hintergrund, Logo, daneben ein Link -->
  <div class="raster min-h-svh bg-white text-[15px] leading-[22px] text-primary-950 dark:bg-dark-primary dark:text-gray-200">
    <div class="mx-auto flex min-h-svh max-w-[1184px] flex-col px-5 pt-5 lg:gap-[26px] lg:px-8 lg:pb-10 lg:pt-6">
      <header
        class="flex items-center justify-between gap-4 max-lg:mb-5"
        :class="{ 'max-lg:hidden': mobilOhneKopf }"
      >
        <GliederungLogo :name="gliederung ?? 'Schleswig-Holstein'" />
        <slot name="aktion" />
      </header>
      <slot />
    </div>
  </div>
</template>

<style scoped>
@media (min-width: 1024px) {
  .raster {
    --linie: rgb(226 232 240 / 0.7);
    background-image:
      linear-gradient(to right, var(--linie) 1px, transparent 1px),
      linear-gradient(to bottom, var(--linie) 1px, transparent 1px);
    background-size: 200px 200px;
  }

  .dark .raster {
    --linie: rgb(30 41 59 / 0.6);
  }
}
</style>
