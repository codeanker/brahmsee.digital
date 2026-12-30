<script setup lang="ts">
import BasicInput from '@/components/BasicInputs/BasicInput.vue'
import BasicTextArea from '@/components/BasicInputs/BasicTextArea.vue'
import Card from '@/components/UIComponents/Card.vue'
import type { Entwurf } from './entwurf'

const entwurf = defineModel<Entwurf>({ required: true })
</script>

<template>
  <Card
    title="Drei Gründe"
    description="Stehen neben der Beschreibung. Ohne Überschrift erscheint ein Grund nicht."
  >
    <div class="flex flex-col gap-6">
      <div
        v-for="(grund, index) in entwurf.gruende"
        :key="index"
        class="flex flex-col gap-3"
      >
        <BasicInput
          v-model="grund.title"
          :label="`Grund ${index + 1}`"
          placeholder="z.B. Direkt am Wasser"
        />
        <BasicTextArea
          v-model="grund.content"
          :label="`Text zu Grund ${index + 1}`"
          :rows="2"
        />
      </div>
    </div>
  </Card>
</template>
