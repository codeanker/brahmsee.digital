<script setup lang="ts">
import BasicEditor from '@/components/BasicInputs/BasicEditor.vue'
import BasicInput from '@/components/BasicInputs/BasicInput.vue'
import Card from '@/components/UIComponents/Card.vue'
import type { Entwurf } from './entwurf'

const entwurf = defineModel<Entwurf>({ required: true })
</script>

<template>
  <Card title="Beschreibung">
    <div class="flex flex-col gap-4">
      <BasicInput
        v-model="entwurf.eventDetailsTitle"
        label="Überschrift"
      />
      <BasicEditor
        v-model="entwurf.eventDetailsContent"
        label="Text"
        ausfuehrlich
      />
    </div>
  </Card>
</template>
