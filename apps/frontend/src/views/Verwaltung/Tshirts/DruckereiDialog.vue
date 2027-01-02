<script setup lang="ts">
import { ref } from 'vue'

import { apiClient } from '@/api'
import BasicDatepicker from '@/components/BasicInputs/BasicDatepicker.vue'
import BasicInput from '@/components/BasicInputs/BasicInput.vue'
import FormDialog from '@/components/UIComponents/FormDialog.vue'
import { useSpeichern } from '@/composables/useSpeichern'
import type { Tshirts } from './useTshirts'

const { tshirts } = defineProps<{ tshirts: Tshirts }>()
const emit = defineEmits<{ close: [] }>()

const form = ref({
  druckerei: tshirts.angebot.druckerei ?? '',
  lieferungBis: tshirts.angebot.lieferungBis,
})
const { mutate: speichern, isPending } = useSpeichern(
  () => apiClient.tshirt.druckerei.mutate({ veranstaltungId: tshirts.angebot.veranstaltungId, ...form.value }),
  {
    laedt: [['tshirt']],
    erfolg: 'Gespeichert',
    fehler: 'Die Angaben konnten nicht gespeichert werden.',
    danach: () => emit('close'),
  }
)
</script>

<template>
  <FormDialog
    title="Druckerei und Lieferung"
    description="Beides steht auch auf der Bestellliste."
    :saving="isPending"
    @submit="speichern()"
    @close="emit('close')"
  >
    <div class="felder-zeile">
      <BasicInput
        v-model="form.druckerei"
        label="Druckerei"
      />
      <BasicDatepicker
        v-model="form.lieferungBis"
        label="Lieferung bis"
        :enable-time-picker="false"
      />
    </div>
  </FormDialog>
</template>
