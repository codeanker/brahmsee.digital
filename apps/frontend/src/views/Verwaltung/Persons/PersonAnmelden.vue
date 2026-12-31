<script setup lang="ts">
import { useMutation, useQuery } from '@tanstack/vue-query'
import { computed, ref, watch } from 'vue'
import { toast } from 'vue-sonner'

import { apiClient } from '@/api'
import BasicSelect from '@/components/BasicInputs/BasicSelect.vue'
import FormDialog from '@/components/UIComponents/FormDialog.vue'
import { errorMessage } from '@/composables/useVeranstaltungPatch'

const props = defineProps<{ personId: string; name: string; gliederungId?: string }>()
const emit = defineEmits<{ close: []; saved: [] }>()

const { data: ausschreibungen } = useQuery({
  queryKey: ['person', 'moeglicheAusschreibungen', props.personId],
  queryFn: () => apiClient.anmeldung.moeglicheAusschreibungen.query({ personId: props.personId }),
})

const veranstaltungId = ref<string>()
const unterveranstaltungId = ref<string>()

const veranstaltungen = computed(() => [
  ...new Map(
    (ausschreibungen.value ?? []).map(({ veranstaltung: { id, name } }) => [id, { value: id, label: name }])
  ).values(),
])
const derVeranstaltung = computed(() =>
  (ausschreibungen.value ?? []).filter(({ veranstaltung }) => veranstaltung.id === veranstaltungId.value)
)

// Meist meldet die eigene Gliederung an
watch(derVeranstaltung, (liste) => {
  const eigene = liste.find(({ gliederung, type }) => type !== 'CREW' && gliederung.id === props.gliederungId)
  unterveranstaltungId.value = (eigene ?? (liste.length === 1 ? liste[0] : undefined))?.id
})

const { mutate: anmelden, isPending } = useMutation({
  mutationFn: () =>
    apiClient.anmeldung.verwaltungCreate.mutate({
      personId: props.personId,
      unterveranstaltungId: unterveranstaltungId.value!,
    }),
  onSuccess: () => {
    toast.success(`${props.name} ist angemeldet`)
    emit('saved')
    emit('close')
  },
  onError: (error) => toast.error(errorMessage(error, 'Die Anmeldung konnte nicht angelegt werden.')),
})
</script>

<template>
  <FormDialog
    title="Person anmelden"
    :description="name"
    action="Anmelden"
    :saving="isPending"
    :disabled="!unterveranstaltungId"
    @submit="anmelden()"
    @close="emit('close')"
  >
    <p
      v-if="ausschreibungen?.length === 0"
      class="mb-0"
    >
      Es gibt gerade keine Ausschreibung, für die {{ name }} noch nicht angemeldet ist.
    </p>
    <template v-else>
      <BasicSelect
        v-model="veranstaltungId"
        label="Veranstaltung"
        required
        :options="veranstaltungen"
      />
      <BasicSelect
        v-if="veranstaltungId"
        v-model="unterveranstaltungId"
        label="Ausschreibung"
        required
        :options="
          derVeranstaltung.map(({ id, type, gliederung }) => ({
            value: id,
            label: type === 'CREW' ? `CREW (${gliederung.name})` : gliederung.name,
          }))
        "
      />
      <p class="mb-0 text-slate-600 dark:text-gray-400">
        Die Anmeldung ist danach offen, mit allen Mahlzeiten und Übernachtungen. Eine E-Mail geht erst raus, wenn du sie
        bestätigst.
      </p>
    </template>
  </FormDialog>
</template>
