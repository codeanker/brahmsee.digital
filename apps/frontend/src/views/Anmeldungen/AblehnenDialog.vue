<script setup lang="ts">
import { ValidateForm } from '@codeanker/validation'
import { ref } from 'vue'

import BasicTextArea from '@/components/BasicInputs/BasicTextArea.vue'
import Button from '@/components/UIComponents/Button.vue'
import Dialog from '@/components/UIComponents/Dialog.vue'

/** Rückfrage vor dem Ablehnen. Die Begründung steht in der E-Mail an die Familie. */
defineProps<{ title: string; description: string }>()
const emit = defineEmits<{ ablehnen: [begruendung: string | undefined]; close: [] }>()

const begruendung = ref('')
</script>

<template>
  <Dialog
    :title="title"
    :description="description"
    schmal
    @close="emit('close')"
  >
    <ValidateForm
      id="ablehnen"
      class="pb-1"
      @submit="emit('ablehnen', begruendung.trim() || undefined)"
    >
      <BasicTextArea
        v-model="begruendung"
        label="Begründung"
        placeholder="Steht in der E-Mail, z.B. alle Plätze sind vergeben"
        :maxlength="1000"
      />
    </ValidateForm>
    <template #aktionen>
      <Button
        color="outline"
        @click="emit('close')"
        >Abbrechen</Button
      >
      <Button
        color="danger"
        type="submit"
        form="ablehnen"
        >Ablehnen</Button
      >
    </template>
  </Dialog>
</template>
