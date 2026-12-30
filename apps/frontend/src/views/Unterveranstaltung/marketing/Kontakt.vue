<script setup lang="ts">
import BasicInput from '@/components/BasicInputs/BasicInput.vue'
import Card from '@/components/UIComponents/Card.vue'
import type { Entwurf } from './entwurf'

const entwurf = defineModel<Entwurf>({ required: true })
</script>

<template>
  <Card
    title="Kontakt"
    description="Steht auf der Seite unter den Fragen und nach der Anmeldung beim Ticket."
  >
    <div class="grid gap-4 sm:grid-cols-2">
      <BasicInput
        v-model="entwurf.kontaktName"
        label="Name"
      />
      <BasicInput
        v-model="entwurf.kontaktTelefon"
        type="tel"
        label="Telefonnummer"
      />
      <BasicInput
        v-model="entwurf.faqEmail"
        class="sm:col-span-2"
        type="email"
        label="E-Mail"
      />
      <BasicInput
        v-model="entwurf.instagramUrl"
        type="url"
        label="Instagram"
        placeholder="https://"
      />
      <BasicInput
        v-model="entwurf.facebookUrl"
        type="url"
        label="Facebook"
        placeholder="https://"
      />
    </div>
  </Card>
</template>
