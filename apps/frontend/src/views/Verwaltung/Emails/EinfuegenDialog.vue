<script setup lang="ts">
import { ValidateForm } from '@codeanker/validation'
import { computed, ref } from 'vue'
import { useMutation } from '@tanstack/vue-query'
import { toast } from 'vue-sonner'

import BasicInput from '@/components/BasicInputs/BasicInput.vue'
import BasicSelect from '@/components/BasicInputs/BasicSelect.vue'
import Button from '@/components/UIComponents/Button.vue'
import Dialog from '@/components/UIComponents/Dialog.vue'
import { errorMessage } from '@/composables/useVeranstaltungPatch'
import { ziele as zielNamen, type Ziel } from '@codeanker/api'
import { bildarten, ladeMailbildHoch } from './mailbild'

export type Einfuegen =
  | { art: 'link'; adresse: string }
  | { art: 'schaltflaeche'; bearbeitet?: boolean; text: string; ziel: Ziel; adresse: string }
  | { art: 'bild'; bearbeitet?: boolean; bildId: string; text: string }

const { eintrag, ziele } = defineProps<{ eintrag: Einfuegen; ziele: readonly Ziel[] }>()
const emit = defineEmits<{ uebernehmen: [Einfuegen]; close: [] }>()

const form = ref<Einfuegen>({ ...eintrag })
const angaben = {
  link: { titel: 'Link', text: 'Ohne Adresse wird der Link entfernt.' },
  schaltflaeche: { titel: 'Schaltfläche', text: 'Führt zu einer Seite in brahmsee.digital oder zu einer eigenen Adresse.' },
  bild: { titel: 'Bild', text: 'PNG, JPEG oder GIF. Das Bild ist über seine Adresse auch ohne Anmeldung zu sehen.' },
}[eintrag.art]
const zielOptionen = computed(() => ziele.map((value) => ({ value, label: zielNamen[value] })))
const mitAdresse = computed(() => form.value.art === 'link' || (form.value.art === 'schaltflaeche' && form.value.ziel === 'ADRESSE'))

/** „example.org“ genügt, das https:// ergänzt das Formular */
const vollstaendig = (adresse: string) => {
  const text = adresse.trim()
  return text === '' || /^(https?:\/\/|mailto:|tel:)/i.test(text) ? text : text.includes('@') ? `mailto:${text}` : `https://${text}`
}

const { mutate: hochladen, isPending } = useMutation({
  mutationFn: ladeMailbildHoch,
  onSuccess: (id) => {
    if (form.value.art === 'bild') form.value.bildId = id
  },
  onError: (error) => toast.error(errorMessage(error, 'Das Bild konnte nicht hochgeladen werden.')),
})
function gewaehlt(event: Event) {
  const feld = event.target as HTMLInputElement
  if (feld.files?.[0]) hochladen(feld.files[0])
  feld.value = ''
}

function absenden() {
  const wert = form.value
  if (wert.art === 'bild') {
    if (wert.bildId === '') return
    emit('uebernehmen', { ...wert, text: (wert.text ?? '').trim() })
    return
  }
  const adresse = mitAdresse.value ? vollstaendig(wert.adresse ?? '') : ''
  if (adresse !== '' && !URL.canParse(adresse)) {
    toast.error('Das ist keine gültige Adresse.')
    return
  }
  emit('uebernehmen', wert.art === 'link' ? { ...wert, adresse } : { ...wert, adresse, text: wert.text.trim() })
}
</script>

<template>
  <Dialog
    :title="angaben.titel"
    :description="angaben.text"
    schmal
    @close="emit('close')"
  >
    <ValidateForm
      id="einfuegen"
      class="flex flex-col gap-4 pb-1"
      @submit="absenden"
    >
      <template v-if="form.art === 'schaltflaeche'">
        <BasicInput
          v-model="form.text"
          label="Beschriftung"
          placeholder="z.B. Zu den Tickets"
          :maxlength="100"
          required
        />
        <BasicSelect
          v-model="form.ziel"
          label="Führt zu"
          :options="zielOptionen"
        />
      </template>
      <BasicInput
        v-if="form.art !== 'bild' && mitAdresse"
        v-model="form.adresse"
        label="Adresse"
        placeholder="https://"
        :maxlength="1000"
        :required="form.art === 'schaltflaeche'"
      />
      <template v-if="form.art === 'bild'">
        <img
          v-if="form.bildId"
          :src="`/api/mail/bild/${form.bildId}`"
          :alt="form.text"
          class="max-h-60 rounded-lg object-contain"
        />
        <label
          class="cursor-pointer self-start rounded-lg border border-gray-200 px-4 py-2 font-medium focus-within:ring-2 focus-within:ring-primary-700 hover:bg-gray-50 dark:border-gray-700 dark:hover:bg-gray-800"
        >
          {{ isPending ? 'Wird hochgeladen' : form.bildId ? 'Anderes Bild wählen' : 'Bild wählen' }}
          <input
            type="file"
            class="sr-only"
            :accept="bildarten"
            :disabled="isPending"
            @change="gewaehlt"
          />
        </label>
        <BasicInput
          v-model="form.text"
          label="Beschreibung"
          placeholder="Für alle, die das Bild nicht sehen"
          :maxlength="300"
        />
      </template>
    </ValidateForm>
    <template #aktionen>
      <Button
        color="outline"
        @click="emit('close')"
        >Abbrechen</Button
      >
      <Button
        type="submit"
        form="einfuegen"
        :disabled="isPending || (form.art === 'bild' && !form.bildId)"
        >Übernehmen</Button
      >
    </template>
  </Dialog>
</template>
