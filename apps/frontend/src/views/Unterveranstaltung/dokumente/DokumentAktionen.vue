<script setup lang="ts">
import { EllipsisHorizontalIcon } from '@heroicons/vue/24/outline'
import { ref, useTemplateRef } from 'vue'

import BasicInput from '@/components/BasicInputs/BasicInput.vue'
import DownloadLink from '@/components/DownloadLink.vue'
import ActionMenu from '@/components/UIComponents/ActionMenu.vue'
import Button from '@/components/UIComponents/Button.vue'
import ConfirmDialog from '@/components/UIComponents/ConfirmDialog.vue'
import Modal from '@/components/UIComponents/Modal.vue'
import { useDokumente, type Dokument } from '@/composables/useDokumente'

const { dokument } = defineProps<{ dokument: Dokument }>()

const { umbenennen, loeschen } = useDokumente()

const modal = useTemplateRef('modal')
const name = ref('')
const loeschenOffen = ref(false)

function oeffnen() {
  name.value = dokument.name
  modal.value?.show()
}

function speichern() {
  umbenennen.mutate({ id: dokument.id, name: name.value.trim() }, { onSuccess: () => modal.value?.hide() })
}
</script>

<template>
  <span class="flex items-center justify-end gap-2">
    <DownloadLink
      :file-id="dokument.fileId"
      :name="dokument.name"
    />
    <ActionMenu
      :items="[
        { name: 'Umbenennen', onSelect: oeffnen },
        { name: 'Löschen', onSelect: () => (loeschenOffen = true), danger: true },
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

    <Modal ref="modal">
      <template #content>
        <form
          class="space-y-5"
          @submit.prevent="speichern"
        >
          <h2 class="mb-0 text-lg font-semibold">Dokument umbenennen</h2>
          <BasicInput
            v-model="name"
            label="Name"
            required
          />
          <div class="flex justify-end gap-3">
            <Button
              color="secondary"
              @click="modal?.hide()"
              >Abbrechen</Button
            >
            <Button
              type="submit"
              :disabled="umbenennen.isPending.value || name.trim() === ''"
              >Speichern</Button
            >
          </div>
        </form>
      </template>
    </Modal>
    <ConfirmDialog
      v-model:open="loeschenOffen"
      title="Dokument löschen"
      :description="`„${dokument.name}“ wird gelöscht und steht Teilnehmenden nicht mehr zur Verfügung.`"
      action="Löschen"
      @confirm="loeschen.mutate(dokument.id)"
    />
  </span>
</template>
