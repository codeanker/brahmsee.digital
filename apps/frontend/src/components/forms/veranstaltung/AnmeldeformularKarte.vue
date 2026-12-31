<script setup lang="ts">
import BasicSwitch from '@/components/BasicInputs/BasicSwitch.vue'
import Card from '@/components/UIComponents/Card.vue'

/** Gilt für die ganze Veranstaltung, die Gliederungen können es nicht ändern */
const fotoAbfragen = defineModel<boolean>({ required: true })
</script>

<template>
  <Card title="Anmeldeformular">
    <BasicSwitch
      v-model="fotoAbfragen"
      label="Foto abfragen"
      hinweis="Für Ticket und Anwesenheit. Familien laden es nach der Anmeldung hoch."
    />
  </Card>
</template>
