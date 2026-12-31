<script lang="ts">
export type Bereich = 'alles' | 'stammdaten' | 'verpflegung' | 'notfall'
</script>

<script setup lang="ts">
import { useMutation } from '@tanstack/vue-query'
import { ref } from 'vue'
import { toast } from 'vue-sonner'

import PersonFelder from '@/components/forms/person/PersonFelder.vue'
import type { PersonBereich } from '@/components/forms/person/personForm'
import FormDialog from '@/components/UIComponents/FormDialog.vue'
import { errorMessage } from '@/composables/useVeranstaltungPatch'
import type { RouterOutput } from '@codeanker/api'

defineProps<{ person: RouterOutput['person']['get']; bereich: Bereich }>()
const emit = defineEmits<{ close: []; saved: [] }>()

const bereiche: Record<Bereich, { titel: string; zeigt: PersonBereich[] }> = {
  alles: { titel: 'Person bearbeiten', zeigt: ['person', 'kontakt', 'notfall', 'verpflegung'] },
  stammdaten: { titel: 'Stammdaten bearbeiten', zeigt: ['person', 'kontakt'] },
  verpflegung: { titel: 'Verpflegung bearbeiten', zeigt: ['verpflegung'] },
  notfall: { titel: 'Notfallkontakte bearbeiten', zeigt: ['notfall'] },
}

const felder = ref<InstanceType<typeof PersonFelder>>()
const { mutate: speichern, isPending } = useMutation({
  mutationFn: async () => felder.value?.speichern(),
  onSuccess: () => {
    toast.success('Änderungen gespeichert')
    emit('saved')
    emit('close')
  },
  onError: (error) => toast.error(errorMessage(error, 'Die Änderungen konnten nicht gespeichert werden.')),
})
</script>

<template>
  <FormDialog
    :title="bereiche[bereich].titel"
    :description="`${person.firstname} ${person.lastname}`"
    :saving="isPending"
    @submit="speichern()"
    @close="emit('close')"
  >
    <PersonFelder
      ref="felder"
      :person="person"
      :bereiche="bereiche[bereich].zeigt"
    />
  </FormDialog>
</template>
