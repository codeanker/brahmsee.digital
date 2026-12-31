<script setup lang="ts">
import { useMutation } from '@tanstack/vue-query'
import { computed, ref } from 'vue'
import { toast } from 'vue-sonner'

import { apiClient } from '@/api'
import BasicRadio from '@/components/BasicInputs/BasicRadio.vue'
import BasicTypeahead from '@/components/BasicInputs/BasicTypeahead.vue'
import FormDialog from '@/components/UIComponents/FormDialog.vue'
import { errorMessage } from '@/composables/useVeranstaltungPatch'
import type { RouterOutput } from '@codeanker/api'
import { dayjs } from '@codeanker/helpers'

type Person = RouterOutput['person']['list']['data'][number]

const props = defineProps<{ personId: string; name: string }>()
const emit = defineEmits<{ close: []; saved: [bleibtId: string] }>()

const andere = ref<Person | null>(null)
const bleibt = ref<'diese' | 'andere'>('diese')

const suchen = async (name: string) => {
  const { data } = await apiClient.person.list.query({
    filter: { name },
    pagination: { pageIndex: 0, pageSize: 20 },
    orderBy: [{ id: 'lastname', desc: false }],
  })
  return data.filter(({ id }) => id !== props.personId)
}
const text = (person?: Person | null) =>
  person
    ? [
        `${person.firstname} ${person.lastname}`,
        person.birthday && dayjs(person.birthday).format('DD.MM.YYYY'),
        person.gliederung?.name,
      ]
        .filter(Boolean)
        .join(', ')
    : ''

const optionen = computed(() => [
  { value: 'diese', label: `${props.name}, gerade geöffnet` },
  { value: 'andere', label: text(andere.value) },
])

const { mutate: zusammenfuehren, isPending } = useMutation({
  mutationFn: async () => {
    const [bleibtId, doppeltId] =
      bleibt.value === 'diese' ? [props.personId, andere.value!.id] : [andere.value!.id, props.personId]
    await apiClient.person.zusammenfuehren.mutate({ bleibtId, doppeltId })
    return bleibtId
  },
  onSuccess: (bleibtId) => {
    toast.success('Personen zusammengeführt')
    emit('saved', bleibtId)
  },
  onError: (error) => toast.error(errorMessage(error, 'Die Personen konnten nicht zusammengeführt werden.')),
})
</script>

<template>
  <FormDialog
    title="Personen zusammenführen"
    description="Für Personen, die doppelt angelegt sind"
    action="Zusammenführen"
    :saving="isPending"
    :disabled="!andere"
    @submit="zusammenfuehren()"
    @close="emit('close')"
  >
    <BasicTypeahead
      v-model="andere"
      label="Zweiter Eintrag"
      placeholder="Name oder E-Mail suchen"
      strict
      required
      :query="suchen"
      :input-formatter="text"
      :result-formatter="text"
    />
    <template v-if="andere">
      <BasicRadio
        v-model="bleibt"
        label="Welche Angaben gelten weiter?"
        :options="optionen"
      />
      <p class="mb-0 text-slate-600 dark:text-gray-400">
        Alle Anmeldungen landen bei der verbleibenden Person. Foto, Notfallkontakte und Konto kommen nur dazu, wenn sie
        dort fehlen. Der andere Eintrag wird gelöscht, das lässt sich nicht rückgängig machen.
      </p>
    </template>
  </FormDialog>
</template>
