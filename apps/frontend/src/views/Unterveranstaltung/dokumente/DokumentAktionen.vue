<script setup lang="ts">
import { EllipsisHorizontalIcon } from '@heroicons/vue/24/outline'
import { ref } from 'vue'

import BasicInput from '@/components/BasicInputs/BasicInput.vue'
import DownloadLink from '@/components/DownloadLink.vue'
import ActionMenu from '@/components/UIComponents/ActionMenu.vue'
import ConfirmDialog from '@/components/UIComponents/ConfirmDialog.vue'
import FormDialog from '@/components/UIComponents/FormDialog.vue'
import { useDokumente, type Dokument } from '@/composables/useDokumente'

const { dokument } = defineProps<{ dokument: Dokument }>()

const { umbenennen, loeschen } = useDokumente()

const umbenannt = ref(false)
const name = ref('')
const loeschenOffen = ref(false)

function oeffnen() {
  name.value = dokument.name
  umbenannt.value = true
}

function speichern() {
  umbenennen.mutate({ id: dokument.id, name: name.value.trim() }, { onSuccess: () => (umbenannt.value = false) })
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

    <FormDialog
      v-if="umbenannt"
      title="Dokument umbenennen"
      :saving="umbenennen.isPending.value"
      :disabled="name.trim() === ''"
      @submit="speichern()"
      @close="umbenannt = false"
    >
      <BasicInput
        v-model="name"
        label="Name"
        required
      />
    </FormDialog>
    <ConfirmDialog
      v-model:open="loeschenOffen"
      title="Dokument löschen"
      :description="`„${dokument.name}“ wird gelöscht und steht Teilnehmenden nicht mehr zur Verfügung.`"
      action="Löschen"
      @confirm="loeschen.mutate(dokument.id)"
    />
  </span>
</template>
