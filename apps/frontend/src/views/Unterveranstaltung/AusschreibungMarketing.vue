<script setup lang="ts">
import { DocumentDuplicateIcon, EyeIcon } from '@heroicons/vue/24/outline'
import { computed, useTemplateRef } from 'vue'
import { toast } from 'vue-sonner'

import FormUnterveranstaltungLandingSettings from '@/components/forms/unterveranstaltung/FormUnterveranstaltungLandingSettings.vue'
import Button from '@/components/UIComponents/Button.vue'
import { useAusschreibung } from '@/composables/useAusschreibung'
import FAQList from '../FAQs/FAQList.vue'

const { id, ausschreibung, refresh } = useAusschreibung()

const faqList = useTemplateRef('faqList')

const publicLink = computed(() => {
  const hostname = ausschreibung.value?.veranstaltung.hostname?.hostname
  return hostname ? `https://${hostname}/ausschreibung/${id.value}` : ''
})

async function copyLink() {
  await navigator.clipboard.writeText(publicLink.value)
  toast.success('Link in Zwischenablage kopiert')
}
</script>

<template>
  <div
    v-if="ausschreibung"
    class="flex flex-col gap-5"
  >
    <section class="card">
      <h2 class="text-lg font-semibold mb-4">Öffentliche Seite</h2>
      <div
        v-if="publicLink"
        class="flex flex-wrap gap-2"
      >
        <input
          :value="publicLink"
          type="text"
          class="form-control grow basis-64"
          aria-label="Link zur öffentlichen Seite"
          readonly
        />
        <Button
          color="secondary"
          aria-label="Link kopieren"
          @click="copyLink"
        >
          <DocumentDuplicateIcon class="size-5" />
        </Button>
        <a
          :href="publicLink"
          target="_blank"
          rel="noopener noreferrer"
          class="flex items-center gap-2 px-3 text-primary-700 dark:text-primary-400"
        >
          <EyeIcon class="size-5" />
          Ansehen
        </a>
      </div>
      <p
        v-else
        class="text-gray-500 dark:text-gray-400 mb-0"
      >
        In den Einstellungen der Veranstaltung fehlt die Adresse der Webseite.
      </p>
    </section>

    <FormUnterveranstaltungLandingSettings
      :unterveranstaltung-id="id"
      :unterveranstaltung="ausschreibung"
      :on-update="refresh"
    />

    <section class="card">
      <div class="flex flex-wrap justify-between items-center gap-3 mb-4">
        <h2 class="text-lg font-semibold mb-0">Fragen & Antworten</h2>
        <Button @click="faqList?.openFormModal()">Frage anlegen</Button>
      </div>
      <FAQList
        ref="faqList"
        :unterveranstaltung-id="id"
      />
    </section>
  </div>
</template>
