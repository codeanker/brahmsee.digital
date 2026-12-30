<script setup lang="ts">
/** Auswahl der Veranstaltung. Erscheint nur, wenn die Familie für mehrere angemeldet ist. */
defineProps<{ veranstaltungen: { id: string; name: string }[] }>()

const id = defineModel<string>({ required: true })
</script>

<template>
  <label
    v-if="veranstaltungen.length > 1"
    class="mb-5 block max-w-sm font-medium print:hidden"
  >
    Veranstaltung
    <select
      v-model="id"
      class="mt-1.5 font-normal"
    >
      <option
        v-for="veranstaltung in veranstaltungen"
        :key="veranstaltung.id"
        :value="veranstaltung.id"
      >
        {{ veranstaltung.name }}
      </option>
    </select>
  </label>
</template>
