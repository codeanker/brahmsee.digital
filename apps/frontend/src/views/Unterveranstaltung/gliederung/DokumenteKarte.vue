<script setup lang="ts">
import { DocumentTextIcon } from '@heroicons/vue/24/outline'

import Card from '@/components/UIComponents/Card.vue'
import { useDokumente } from '@/composables/useDokumente'
import { formatFileInfo } from '@/helpers/formatFile'
import DokumentAktionen from '../dokumente/DokumentAktionen.vue'
import DokumentHochladen from '../dokumente/DokumentHochladen.vue'

const { dokumente } = useDokumente()
</script>

<template>
  <Card
    title="Dokumente"
    description="Teilnehmende finden sie bei ihrem Ticket."
  >
    <ul
      v-if="dokumente && dokumente.length > 0"
      class="mb-3.5"
    >
      <li
        v-for="dokument in dokumente"
        :key="dokument.id"
        class="flex items-center gap-3 border-t border-gray-200 py-2.5 dark:border-gray-700"
      >
        <DocumentTextIcon
          class="size-5 shrink-0 text-primary-700 dark:text-primary-400"
          aria-hidden="true"
        />
        <span class="min-w-0 grow">
          <b class="block break-words font-semibold">{{ dokument.name }}</b>
          <span class="text-sm text-slate-600 dark:text-gray-400">{{
            formatFileInfo(dokument.mimetype, dokument.size)
          }}</span>
        </span>
        <DokumentAktionen :dokument="dokument" />
      </li>
    </ul>
    <DokumentHochladen
      text="Dokument hochladen"
      color="outline"
    />
  </Card>
</template>
