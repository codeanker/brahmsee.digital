<script setup lang="ts">
import Button from '@/components/UIComponents/Button.vue'
import { loggedInAccount } from '@/composables/useAuthentication'
</script>

<template>
  <div class="mx-auto max-w-lg px-5 py-16 text-center">
    <h1 class="mb-2 text-2xl font-bold">Diese Seite gibt es hier nicht</h1>
    <p class="mb-6 text-slate-600 dark:text-gray-400">
      Die Adresse stimmt nicht, der Eintrag wurde gelöscht oder dein Account darf ihn nicht sehen.
    </p>
    <Button
      color="primary"
      :to="{ name: loggedInAccount ? 'Dashboard' : 'Login' }"
    >
      {{ loggedInAccount ? 'Zur Startseite' : 'Zum Login' }}
    </Button>
  </div>
</template>
