<script setup lang="ts">
import GliederungLogo from '@/components/UIComponents/GliederungLogo.vue'

defineProps<{
  gliederung?: string
  /** Auf dem Smartphone bringt der Inhalt seinen eigenen Kopf mit */
  mobilOhneKopf?: boolean
  /** Seiten mit einer Tabelle sind schmaler als die Anmeldung */
  schmal?: boolean
  /** Grüner Schein oben rechts */
  schein?: boolean
}>()
</script>

<template>
  <!-- Öffentliche Seiten einer Gliederung: feines Raster im Hintergrund, Logo, daneben ein Link -->
  <div class="raster relative min-h-svh overflow-clip bg-white text-[15px] leading-[22px] text-primary-950 dark:bg-dark-primary dark:text-gray-200">
    <div
      v-if="schein"
      aria-hidden="true"
      class="schein absolute rounded-full print:hidden"
    />
    <div
      class="relative mx-auto flex min-h-svh flex-col px-5 pt-5 lg:gap-[26px] lg:px-8 lg:pb-10 lg:pt-6"
      :class="schmal ? 'max-w-[1064px]' : 'max-w-[1184px]'"
    >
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
.schein {
  right: -60px;
  top: -120px;
  width: min(760px, 120vw);
  height: 620px;
  background: radial-gradient(closest-side, rgb(74 222 128 / 0.38), rgb(74 222 128 / 0));
}

.dark .schein {
  opacity: 0.4;
}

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
