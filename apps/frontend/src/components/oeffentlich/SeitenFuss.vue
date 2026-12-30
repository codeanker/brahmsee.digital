<script setup lang="ts">
defineProps<{ instagram?: string | null; facebook?: string | null }>()

const version = import.meta.env.VITE_APP_VERSION || '0.0.0'
const jahr = new Date().getFullYear()
</script>

<template>
  <footer
    class="flex items-center justify-between gap-x-4 gap-y-3 text-[14px] leading-5 text-slate-600 dark:text-gray-400 max-lg:flex-col max-lg:items-start print:hidden"
  >
    <span :title="`Version ${version}`">© {{ jahr }} DLRG Landesverband Schleswig-Holstein e.V.</span>
    <nav
      aria-label="Rechtliches"
      class="flex flex-wrap gap-x-[18px] gap-y-1 max-lg:self-center"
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
  </footer>
</template>
