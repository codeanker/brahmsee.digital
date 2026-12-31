<script setup lang="ts">
import { TrashIcon } from '@heroicons/vue/24/outline'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { computed, ref, watch } from 'vue'
import { toast } from 'vue-sonner'

import { apiClient } from '@/api'
import AddressFields, { type IAddress } from '@/components/BasicInputs/AddressFields.vue'
import BasicInput from '@/components/BasicInputs/BasicInput.vue'
import Button from '@/components/UIComponents/Button.vue'
import ConfirmDialog from '@/components/UIComponents/ConfirmDialog.vue'
import FormDialog from '@/components/UIComponents/FormDialog.vue'
import Loading from '@/components/UIComponents/Loading.vue'
import { errorMessage } from '@/composables/useVeranstaltungPatch'

/** Ohne ID wird ein neuer Ort angelegt */
const props = defineProps<{ ortId?: string }>()
const emit = defineEmits<{ close: [] }>()

const queryClient = useQueryClient()
const { data: ort, error } = useQuery({
  queryKey: ['ort', 'get', props.ortId],
  queryFn: () => apiClient.ort.verwaltungGet.query({ id: props.ortId! }),
  enabled: props.ortId !== undefined,
})

type Form = { name: string; address: IAddress }
const leer: IAddress = { street: '', streetNumber: '', zip: '', city: '', country: 'DE' }
const form = ref<Form | undefined>(props.ortId ? undefined : { name: '', address: leer })
watch(
  ort,
  (ort) => {
    if (!ort || form.value) return
    const { lat, lon, ...address } = ort.address ?? { ...leer, lat: null, lon: null }
    form.value = {
      name: ort.name,
      address: {
        ...address,
        country: address.country || 'DE',
        position: lat && lon ? { lat: Number(lat), lon: Number(lon) } : undefined,
      },
    }
  },
  { immediate: true }
)

const verwendet = computed(() => ort.value?._count.Veranstaltung ?? 0)
const beschreibung = computed(() => {
  if (!ort.value) return undefined
  if (verwendet.value === 0) return 'Wird noch in keiner Veranstaltung verwendet'
  return `Wird in ${verwendet.value} ${verwendet.value === 1 ? 'Veranstaltung' : 'Veranstaltungen'} verwendet`
})

async function fertig(text: string) {
  toast.success(text)
  emit('close')
  await queryClient.invalidateQueries({ queryKey: ['ort'] })
}

const { mutate: speichern, isPending } = useMutation({
  mutationFn: async () => {
    if (props.ortId) await apiClient.ort.verwaltungPatch.mutate({ id: props.ortId, data: form.value! })
    else await apiClient.ort.verwaltungCreate.mutate({ data: form.value! })
  },
  onSuccess: () => fertig(props.ortId ? 'Änderungen gespeichert' : 'Ort angelegt'),
  onError: (e) => toast.error(errorMessage(e, 'Der Ort konnte nicht gespeichert werden.')),
})
const { mutate: loeschen, isPending: loeschtGerade } = useMutation({
  mutationFn: () => apiClient.ort.verwaltungRemove.mutate({ id: props.ortId! }),
  onSuccess: () => fertig('Ort gelöscht'),
  onError: (e) => toast.error(errorMessage(e, 'Der Ort konnte nicht gelöscht werden.')),
})
</script>

<template>
  <FormDialog
    :title="ortId ? 'Ort bearbeiten' : 'Ort anlegen'"
    :description="beschreibung"
    :saving="isPending"
    :disabled="!form"
    @submit="speichern()"
    @close="emit('close')"
  >
    <template v-if="form">
      <BasicInput
        v-model="form.name"
        label="Name"
        required
      />
      <AddressFields v-model="form.address" />
    </template>
    <p
      v-else-if="error"
      class="mb-0"
    >
      Diesen Ort gibt es nicht mehr.
    </p>
    <Loading v-else />

    <template
      v-if="ort"
      #aktionen
    >
      <ConfirmDialog
        title="Ort löschen?"
        :description="`${ort.name} steht danach bei neuen Veranstaltungen nicht mehr zur Auswahl.`"
        action="Löschen"
        @confirm="loeschen()"
      >
        <Button
          color="danger-outline"
          class="mr-auto flex items-center"
          :disabled="verwendet > 0 || loeschtGerade"
          :title="verwendet > 0 ? 'Ein verwendeter Ort lässt sich nicht löschen' : undefined"
        >
          <TrashIcon class="size-5" />
          <span>Löschen</span>
        </Button>
      </ConfirmDialog>
    </template>
  </FormDialog>
</template>
