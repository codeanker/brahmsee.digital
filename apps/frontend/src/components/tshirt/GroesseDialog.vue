<script setup lang="ts">
import { ref } from 'vue'

import { apiClient } from '@/api'
import FormDialog from '@/components/UIComponents/FormDialog.vue'
import { useSpeichern } from '@/composables/useSpeichern'
import type { AnmeldungDetail } from '@/composables/useAnmeldung'
import { alsGroesseId, OHNE } from './groesse'
import GroesseFeld from './GroesseFeld.vue'

type Bestellung = Pick<AnmeldungDetail, 'id' | 'tshirtBestellt' | 'tshirtGroesse' | 'tshirtAngebot'> & {
  person: { firstname: string }
}

const { anmeldung, eigene } = defineProps<{
  anmeldung: Bestellung
  /** Die eigene Anmeldung beim Ticket, sonst die einer Gliederung */
  eigene?: boolean
}>()
const emit = defineEmits<{ close: []; gespeichert: [] }>()

const { tshirtBestellt, tshirtGroesse } = anmeldung
const groesse = ref(tshirtGroesse?.id ?? (tshirtBestellt ? undefined : OHNE))

const { mutate: speichern, isPending } = useSpeichern(
  () => {
    const input = { anmeldungId: anmeldung.id, groesseId: alsGroesseId(groesse.value!) }
    return eigene ? apiClient.tshirt.eigenePatch.mutate(input) : apiClient.tshirt.anmeldungPatch.mutate(input)
  },
  {
    laedt: [['tshirt'], ['crew']],
    erfolg: 'T-Shirt gespeichert',
    fehler: 'Die Größe konnte nicht gespeichert werden.',
    danach: () => {
      emit('gespeichert')
      emit('close')
    },
  }
)
</script>

<template>
  <FormDialog
    title="T-Shirt"
    :description="`Für ${anmeldung.person.firstname}`"
    :saving="isPending"
    @submit="speichern()"
    @close="emit('close')"
  >
    <GroesseFeld
      v-if="anmeldung.tshirtAngebot"
      v-model="groesse"
      :angebot="anmeldung.tshirtAngebot"
    />
  </FormDialog>
</template>
