<script setup lang="ts">
import { ohneSpalten, type Mengen } from './rechnen'

defineProps<{ mengen: Mengen; weitere?: boolean }>()
</script>

<template>
  <td class="font-semibold">{{ mengen.personen }}</td>
  <td>{{ mengen.unter16 }}</td>
  <td>{{ mengen.omnivor }}</td>
  <td>{{ mengen.vegetarisch }}</td>
  <td>{{ mengen.vegan }}</td>
  <td
    v-for="{ feld } in ohneSpalten"
    :key="feld"
    :class="{ 'text-slate-600 dark:text-gray-400': mengen[feld] === 0 }"
  >
    {{ mengen[feld] }}
  </td>
  <td
    v-if="weitere"
    :class="{ 'text-slate-600 dark:text-gray-400': mengen.weitere === 0 }"
  >
    {{ mengen.weitere }}
  </td>
</template>
