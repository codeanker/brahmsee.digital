<script setup lang="ts">
import EssSymbol from './EssSymbol.vue'
import { ohneSpalten } from './rechnen'

/** Spaltenköpfe der Mengentabellen, passend zu `MengenZellen` */
defineProps<{ weitere?: boolean }>()
</script>

<template>
  <th scope="col">Personen</th>
  <th scope="col"><span class="whitespace-nowrap">Unter 16</span></th>
  <th scope="col">
    <span class="flex items-center gap-1.5"><EssSymbol art="OMNIVOR" name="Omnivor" /><span class="max-md:hidden" aria-hidden="true">Omnivor</span></span>
  </th>
  <th scope="col">
    <span class="flex items-center gap-1.5"><EssSymbol art="VEGETARISCH" name="Vegetarisch" /><span class="max-md:hidden" aria-hidden="true">Vegetarisch</span></span>
  </th>
  <th scope="col">
    <span class="flex items-center gap-1.5"><EssSymbol art="VEGAN" name="Vegan" /><span class="max-md:hidden" aria-hidden="true">Vegan</span></span>
  </th>
  <th
    v-for="{ feld, name } in ohneSpalten"
    :key="feld"
    scope="col"
  >
    {{ name }}
  </th>
  <th
    v-if="weitere"
    scope="col"
  >
    Weitere
  </th>
</template>
