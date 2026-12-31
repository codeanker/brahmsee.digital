<script setup lang="ts">
import { PencilSquareIcon } from '@heroicons/vue/24/outline'

import Button from '@/components/UIComponents/Button.vue'
import EmailListe from './EmailListe.vue'
import EmailsRahmen from './EmailsRahmen.vue'
import { useBereich } from './useEmails'

const { optionen, adresse } = useBereich()
</script>

<template>
  <EmailsRahmen beschreibung="An Teilnehmende, Crew und Gliederungen dieser Veranstaltung schreiben.">
    <template
      v-if="optionen?.darf.schreiben"
      #aktionen
    >
      <Button
        class="flex items-center"
        :to="adresse('E-Mail schreiben')"
      >
        <PencilSquareIcon class="size-5" />
        <span>E-Mail schreiben</span>
      </Button>
    </template>
    <EmailListe />
  </EmailsRahmen>
</template>
