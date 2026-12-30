<script setup lang="ts">
import { DocumentTextIcon } from '@heroicons/vue/24/outline'

import Card from '@/components/UIComponents/Card.vue'
import Loading from '@/components/UIComponents/Loading.vue'
import { useDokumente } from '@/composables/useDokumente'
import { formatFileInfo } from '@/helpers/formatFile'
import DokumentAktionen from './dokumente/DokumentAktionen.vue'
import DokumentHochladen from './dokumente/DokumentHochladen.vue'

const { dokumente } = useDokumente()
</script>

<template>
  <div class="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_300px]">
    <Loading
      v-if="!dokumente"
      color="primary"
    />
    <p
      v-else-if="dokumente.length === 0"
      class="text-gray-500 dark:text-gray-400"
    >
      Noch keine Dokumente hochgeladen.
    </p>
    <div
      v-else
      class="overflow-x-auto"
    >
      <table class="w-full">
        <thead>
          <tr class="border-b-2 border-gray-300 text-left dark:border-gray-700">
            <th class="px-2 py-3 font-semibold">Dokument</th>
            <th class="px-2 py-3 font-semibold">Größe</th>
            <th class="hidden px-2 py-3 font-semibold md:table-cell">Hochgeladen von</th>
            <th class="px-2 py-3"><span class="sr-only">Aktionen</span></th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="dokument in dokumente"
            :key="dokument.id"
            class="even:bg-slate-50 dark:even:bg-slate-800"
          >
            <td class="px-2 py-3">
              <span class="flex items-center gap-3">
                <DocumentTextIcon
                  class="size-6 shrink-0 text-primary-700 dark:text-primary-400"
                  aria-hidden="true"
                />
                <span class="min-w-0 break-words">{{ dokument.name }}</span>
              </span>
            </td>
            <td class="whitespace-nowrap px-2 py-3">{{ formatFileInfo(dokument.mimetype, dokument.size) }}</td>
            <td class="hidden px-2 py-3 md:table-cell">{{ dokument.uploadedBy }}</td>
            <td class="px-2 py-3"><DokumentAktionen :dokument="dokument" /></td>
          </tr>
        </tbody>
      </table>
    </div>

    <Card
      title="Dokument hochladen"
      description="Teilnehmende finden die Dokumente bei ihrem Ticket."
    >
      <DokumentHochladen
        text="Datei auswählen"
        full
      />
    </Card>
  </div>
</template>
