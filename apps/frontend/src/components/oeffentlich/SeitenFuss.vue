<script setup lang="ts">
defineProps<{ instagram?: string | null; facebook?: string | null }>()

const version = import.meta.env.VITE_APP_VERSION || '0.0.0'
const jahr = new Date().getFullYear()
</script>

<template>
  <!-- Richtet sich nach der eigenen Breite, damit auch die Vorschau der Marketingseite stimmt -->
  <footer class="[container:seite/inline-size] print:hidden">
    <div
      class="flex items-center justify-between gap-x-4 gap-y-3 text-[14px] leading-[20px] text-gray-600 dark:text-gray-400 seite-mobil:flex-col seite-mobil:items-start"
    >
    <span :title="`Version ${version}`">© {{ jahr }} DLRG Landesverband Schleswig-Holstein e.V.</span>
    <nav
      aria-label="Rechtliches"
      class="flex flex-wrap gap-x-[18px] gap-y-1 seite-mobil:self-center"
    >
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
        v-if="instagram"
        :href="instagram"
        target="_blank"
        rel="noopener noreferrer"
        class="link"
        >Instagram</a
      >
      <a
        v-if="facebook"
        :href="facebook"
        target="_blank"
        rel="noopener noreferrer"
        class="link"
        >Facebook</a
      >
    </nav>
    </div>
  </footer>
</template>
