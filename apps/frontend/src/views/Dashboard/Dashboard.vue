<script setup lang="ts">
import { loggedInAccount } from '@/composables/useAuthentication'
import AlleVeranstaltungen from './AlleVeranstaltungen.vue'
import GliederungVeranstaltungen from './GliederungVeranstaltungen.vue'
</script>

<template>
  <GliederungVeranstaltungen v-if="loggedInAccount?.role === 'GLIEDERUNG_ADMIN'" />
  <AlleVeranstaltungen v-else />
</template>
