<script setup lang="ts">
import { ArrowUpTrayIcon, DocumentTextIcon, EllipsisHorizontalIcon } from '@heroicons/vue/24/outline'
import { useMutation, useQuery } from '@tanstack/vue-query'
import { computed, ref, useTemplateRef } from 'vue'
import { toast } from 'vue-sonner'

import { apiClient } from '@/api'
import BasicInput from '@/components/BasicInputs/BasicInput.vue'
import DownloadLink from '@/components/DownloadLink.vue'
import ActionMenu from '@/components/UIComponents/ActionMenu.vue'
import Button from '@/components/UIComponents/Button.vue'
import Loading from '@/components/UIComponents/Loading.vue'
import Modal from '@/components/UIComponents/Modal.vue'
import { useAusschreibung } from '@/composables/useAusschreibung'
import { formatFileInfo } from '@/helpers/formatFile'
import { handleUpload } from '@/helpers/handleUpload'
import type { RouterInput, RouterOutput } from '@codeanker/api'

type Dokument = RouterOutput['unterveranstaltung']['documents'][number]
type Aenderung = NonNullable<RouterInput['unterveranstaltung']['gliederungPatch']['data']>

const { id, refresh } = useAusschreibung()

const { data: dokumente } = useQuery({
  queryKey: ['ausschreibung', id, 'dokumente'],
  queryFn: () => apiClient.unterveranstaltung.documents.query({ id: id.value }),
})

const speichern = async (data: Aenderung) => {
  await apiClient.unterveranstaltung.gliederungPatch.mutate({ id: id.value, data })
  await refresh()
}

const fileInput = useTemplateRef('fileInput')
const { mutate: hochladen, isPending: laedtHoch } = useMutation({
  mutationFn: async (file: File) => {
    const { id: fileId } = await handleUpload(file)
    await speichern({ addDocuments: [{ name: file.name.replace(/\.[^.]+$/, ''), fileId }] })
  },
  onSuccess: () => toast.success('Dokument hochgeladen'),
  onError: () => toast.error('Das Dokument konnte nicht hochgeladen werden.'),
})

function onFileChanged(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (file) hochladen(file)
  input.value = ''
}

const modal = useTemplateRef('modal')
const auswahl = ref<{ aktion: 'umbenennen' | 'loeschen'; dokument: Dokument }>()
const neuerName = ref('')
const nameFehlt = computed(() => auswahl.value?.aktion === 'umbenennen' && neuerName.value.trim() === '')

function oeffnen(aktion: 'umbenennen' | 'loeschen', dokument: Dokument) {
  auswahl.value = { aktion, dokument }
  neuerName.value = dokument.name
  modal.value?.show()
}

const { mutate: aendern, isPending: speichert } = useMutation({
  mutationFn: async () => {
    if (!auswahl.value) return
    const { aktion, dokument } = auswahl.value
    await speichern(
      aktion === 'umbenennen'
        ? { updateDocuments: [{ id: dokument.id, name: neuerName.value.trim() }] }
        : { deleteDocumentIds: [dokument.id] }
    )
  },
  onSuccess: () => {
    modal.value?.hide()
    toast.success(auswahl.value?.aktion === 'loeschen' ? 'Dokument gelöscht' : 'Dokument umbenannt')
  },
  onError: () => toast.error('Die Änderung konnte nicht gespeichert werden.'),
})

const accept = '.pdf,.xlsx,.xls,.png,.jpg,.jpeg,.zip,.doc,.docx'
</script>

<template>
  <div class="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_300px] gap-5 items-start">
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
          <tr class="border-b-2 border-gray-300 dark:border-gray-700 text-left">
            <th class="font-semibold px-2 py-3">Dokument</th>
            <th class="font-semibold px-2 py-3">Größe</th>
            <th class="font-semibold px-2 py-3 hidden md:table-cell">Hochgeladen von</th>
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
                <span class="break-words min-w-0">{{ dokument.name }}</span>
              </span>
            </td>
            <td class="px-2 py-3 whitespace-nowrap">{{ formatFileInfo(dokument.mimetype, dokument.size) }}</td>
            <td class="px-2 py-3 hidden md:table-cell">{{ dokument.uploadedBy }}</td>
            <td class="px-2 py-3">
              <span class="flex items-center justify-end gap-2">
                <DownloadLink
                  :file-id="dokument.fileId"
                  :name="dokument.name"
                />
                <ActionMenu
                  :items="[
                    { name: 'Umbenennen', onSelect: () => oeffnen('umbenennen', dokument) },
                    { name: 'Löschen', onSelect: () => oeffnen('loeschen', dokument), danger: true },
                  ]"
                >
                  <button
                    type="button"
                    :aria-label="`Aktionen für ${dokument.name}`"
                    class="rounded-lg p-2 hover:bg-gray-100 dark:hover:bg-gray-700"
                  >
                    <EllipsisHorizontalIcon class="size-5" />
                  </button>
                </ActionMenu>
              </span>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <section class="card">
      <h2 class="text-lg font-semibold mb-3">Dokument hochladen</h2>
      <p class="text-gray-500 dark:text-gray-400 mb-4">Teilnehmende finden die Dokumente bei ihrem Ticket.</p>
      <Button
        full
        class="flex items-center"
        :disabled="laedtHoch"
        @click="fileInput?.click()"
      >
        <ArrowUpTrayIcon class="size-5" />
        <span>{{ laedtHoch ? 'Wird hochgeladen' : 'Datei auswählen' }}</span>
      </Button>
      <input
        ref="fileInput"
        type="file"
        class="hidden"
        aria-label="Dokument auswählen"
        :accept="accept"
        @change="onFileChanged"
      />
    </section>
  </div>

  <Modal ref="modal">
    <template #content>
      <form
        v-if="auswahl"
        class="space-y-5"
        @submit.prevent="aendern()"
      >
        <template v-if="auswahl.aktion === 'umbenennen'">
          <h2 class="text-lg font-semibold mb-0">Dokument umbenennen</h2>
          <BasicInput
            v-model="neuerName"
            label="Name"
            required
          />
        </template>
        <template v-else>
          <h2 class="text-lg font-semibold mb-0">Dokument löschen</h2>
          <p>„{{ auswahl.dokument.name }}“ wird gelöscht und steht Teilnehmenden nicht mehr zur Verfügung.</p>
        </template>
        <div class="flex justify-end gap-3">
          <Button
            color="secondary"
            @click="modal?.hide()"
          >
            Abbrechen
          </Button>
          <Button
            type="submit"
            :color="auswahl.aktion === 'loeschen' ? 'danger' : 'primary'"
            :disabled="speichert || nameFehlt"
          >
            {{ auswahl.aktion === 'loeschen' ? 'Löschen' : 'Speichern' }}
          </Button>
        </div>
      </form>
    </template>
  </Modal>
</template>
