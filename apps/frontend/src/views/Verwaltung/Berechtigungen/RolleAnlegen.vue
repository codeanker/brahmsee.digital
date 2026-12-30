<script setup lang="ts">
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { toast } from 'vue-sonner'

import { apiClient } from '@/api'
import BasicInput from '@/components/BasicInputs/BasicInput.vue'
import BasicSelect from '@/components/BasicInputs/BasicSelect.vue'
import BasicTextArea from '@/components/BasicInputs/BasicTextArea.vue'
import FormSheet from '@/components/UIComponents/FormSheet.vue'
import RadioKarten from '@/components/UIComponents/RadioKarten.vue'
import { errorMessage } from '@/composables/useVeranstaltungPatch'
import type { RouterInput } from '@codeanker/api'
import { geltungen } from './geltungen'

type Geltung = RouterInput['rolle']['create']['geltung']

const { vorlage } = defineProps<{ vorlage?: { id: string; geltung: Geltung; beschreibung: string } }>()
const emit = defineEmits<{ close: [] }>()

const keine = 'keine'
const name = ref('')
const beschreibung = ref(vorlage?.beschreibung ?? '')
const geltung = ref<Geltung>(vorlage?.geltung ?? 'VERANSTALTUNG')
const vorlageId = ref<string>(vorlage?.id ?? keine)

const { data } = useQuery({ queryKey: ['rolle', 'list'], queryFn: () => apiClient.rolle.list.query() })

const router = useRouter()
const queryClient = useQueryClient()
const { mutate: anlegen, isPending } = useMutation({
  mutationFn: () =>
    apiClient.rolle.create.mutate({
      name: name.value,
      beschreibung: beschreibung.value,
      geltung: geltung.value,
      vorlageId: vorlageId.value === keine ? null : vorlageId.value,
    }),
  onSuccess: async ({ id }) => {
    toast.success('Rolle angelegt')
    emit('close')
    await queryClient.invalidateQueries({ queryKey: ['rolle'] })
    await router.push({ name: 'Berechtigungen Rolle', params: { rolleId: id } })
  },
  onError: (error) => toast.error(errorMessage(error, 'Die Rolle konnte nicht angelegt werden.')),
})
</script>

<template>
  <FormSheet
    title="Rolle anlegen"
    description="Die Rechte stellst du im nächsten Schritt ein."
    action="Weiter zu den Rechten"
    weiter
    :saving="isPending"
    @submit="anlegen()"
    @close="emit('close')"
  >
    <BasicInput
      v-model="name"
      label="Name"
      required
      :maxlength="60"
    />
    <BasicTextArea
      v-model="beschreibung"
      label="Wofür ist die Rolle?"
      :rows="2"
      :maxlength="200"
    />
    <RadioKarten
      v-model="geltung"
      label="Gilt für"
      :options="geltungen"
    />
    <div class="kurzes-feld">
      <BasicSelect
        v-model="vorlageId"
        label="Rechte übernehmen von"
        :options="[
          { value: keine, label: 'Keine, leer anfangen' },
          ...(data?.rollen ?? []).map((rolle) => ({ value: rolle.id, label: rolle.name })),
        ]"
      />
      <p class="mb-0 mt-1.5 text-sm text-slate-600 dark:text-gray-400">
        Du kannst eine vorhandene Rolle als Vorlage nehmen.
      </p>
    </div>
  </FormSheet>
</template>
