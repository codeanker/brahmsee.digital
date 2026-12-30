<script setup lang="ts">
import { eigeneGliederung } from '@/composables/useAuthentication'
import { darfPlattform, verwaltetVeranstaltung } from '@/composables/useRechte'
import AlleVeranstaltungen from './AlleVeranstaltungen.vue'
import GliederungVeranstaltungen from './GliederungVeranstaltungen.vue'
</script>

<template>
  <GliederungVeranstaltungen v-if="!verwaltetVeranstaltung(undefined) || (eigeneGliederung && !darfPlattform('*'))" />
  <AlleVeranstaltungen v-else />
</template>
