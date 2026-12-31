<script setup lang="ts">
const version = `${import.meta.env.VITE_APP_VERSION || 'unknown'}-${import.meta.env.VITE_APP_COMMIT_HASH || 'unknown'}`
</script>

<template>
  <footer class="flex flex-wrap justify-center">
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
</template>
