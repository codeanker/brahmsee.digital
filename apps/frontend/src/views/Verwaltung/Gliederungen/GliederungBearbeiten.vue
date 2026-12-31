<script setup lang="ts">
import { useMutation, useQueryClient } from '@tanstack/vue-query'
import { ref } from 'vue'
import { toast } from 'vue-sonner'

import { apiClient } from '@/api'
import BasicInput from '@/components/BasicInputs/BasicInput.vue'
import FormDialog from '@/components/UIComponents/FormDialog.vue'
import { errorMessage } from '@/composables/useVeranstaltungPatch'
import type { RouterOutput } from '@codeanker/api'

/** Ohne Gliederung wird eine neue angelegt */
const props = defineProps<{ gliederung?: RouterOutput['gliederung']['verwaltungGet'] }>()
const emit = defineEmits<{ close: []; saved: [id: string] }>()

const form = ref({
  name: props.gliederung?.name ?? '',
  edv: props.gliederung?.edv ?? '',
  domain: props.gliederung?.domain ?? '',
})

const queryClient = useQueryClient()
const { mutate: speichern, isPending } = useMutation({
  mutationFn: async () => {
    if (!props.gliederung) return (await apiClient.gliederung.verwaltungCreate.mutate({ data: form.value })).id
    await apiClient.gliederung.verwaltungPatch.mutate({ id: props.gliederung.id, data: form.value })
    return props.gliederung.id
  },
  onSuccess: async (id) => {
    toast.success(props.gliederung ? 'Änderungen gespeichert' : 'Gliederung angelegt')
    emit('saved', id)
    await queryClient.invalidateQueries({ queryKey: ['gliederung'] })
  },
  onError: (e) => toast.error(errorMessage(e, 'Die Gliederung konnte nicht gespeichert werden.')),
})
</script>

<template>
  <FormDialog
    :title="gliederung ? 'Gliederung bearbeiten' : 'Gliederung anlegen'"
    :saving="isPending"
    @submit="speichern()"
    @close="emit('close')"
  >
    <BasicInput
      v-model="form.name"
      label="Name"
      placeholder="z.B. Eckernförde"
      required
    />
    <BasicInput
      v-model="form.edv"
      label="EDV-Nummer"
      breite="betrag"
      required
    />
    <BasicInput
      v-model="form.domain"
      label="Domain"
      placeholder="z.B. musterstadt.example.org"
    />
  </FormDialog>
</template>
