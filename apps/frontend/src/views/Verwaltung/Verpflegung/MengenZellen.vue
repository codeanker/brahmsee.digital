<script setup lang="ts">
import OhneZahl from './OhneZahl.vue'
import { ohneSpalten, type Mengen, type OhneZiel } from './rechnen'

defineProps<{ mengen: Mengen; ziel?: OhneZiel }>()
</script>

<template>
  <td class="font-semibold">{{ mengen.personen }}</td>
  <td>{{ mengen.unter16 }}</td>
  <td>{{ mengen.omnivor }}</td>
  <td>{{ mengen.vegetarisch }}</td>
  <td>{{ mengen.vegan }}</td>
  <td
    v-for="{ feld, name, art } in ohneSpalten"
    :key="feld"
  >
    <OhneZahl
      :anzahl="mengen[feld]"
      :name="name"
      :ziel="ziel?.(art)"
    />
  </td>
</template>
