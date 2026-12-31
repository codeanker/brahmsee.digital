<script setup lang="ts">
import { ref } from 'vue'

import InputFileUploadArea from '../BasicInputs/InputFileUploadArea.vue'
import Button from './Button.vue'
import Loading from '../UIComponents/Loading.vue'

import Dialog from './Dialog.vue'
import { apiClient } from '@/api'
import { handleUpload } from '@/helpers/handleUpload'

const props = defineProps<{
  personId: string
  showRemove?: boolean
}>()

const emit = defineEmits<{
  deleted: []
  uploaded: [photoId: string]
}>()

const offen = ref(false)
const open = () => (offen.value = true)
const close = () => (offen.value = false)

const uploadPending = ref(false)
async function upload(toUploadFile: File) {
  uploadPending.value = true
  try {
    const res = await handleUpload(toUploadFile)
    await apiClient.person.patch.mutate({
      id: props.personId,
      data: {
        photoId: res.id,
      },
    })
    emit('uploaded', res.id)
    close()
  } catch (error) {
    console.error(error)
  }
  uploadPending.value = false
}

async function remove() {
  uploadPending.value = true
  try {
    await apiClient.person.patch.mutate({
      id: props.personId,
      data: {
        photoId: null,
      },
    })
    emit('deleted')
    close()
  } catch (error) {
    console.error(error)
  }
  uploadPending.value = false
}

defineExpose({ open, close })
</script>

<template>
  <Dialog
    v-if="offen"
    title="Bild auswählen"
    schmal
    @close="close"
  >
    <div
      v-if="uploadPending"
      class="flex flex-col items-center"
      role="status"
    >
      <Loading size="md" />
      Dein Bild wird hochgeladen
    </div>
    <InputFileUploadArea
      v-else
      accept="image/*"
      :multiple="false"
      upload-text="Bild hier hin ziehen oder klicken."
      class="w-full"
      :on-upload="upload"
    />
    <template
      v-if="showRemove"
      #aktionen
    >
      <Button
        color="danger-outline"
        :disabled="uploadPending"
        @click="remove"
        >Bild entfernen</Button
      >
    </template>
  </Dialog>
</template>
