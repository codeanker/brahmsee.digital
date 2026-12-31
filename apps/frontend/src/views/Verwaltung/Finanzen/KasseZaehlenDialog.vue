<script setup lang="ts">
import { zaehleGeld } from '@codeanker/api'
import { dayjs, formatCent } from '@codeanker/helpers'
import { computed, ref } from 'vue'

import { apiClient } from '@/api'
import BasicInput from '@/components/BasicInputs/BasicInput.vue'
import FormDialog from '@/components/UIComponents/FormDialog.vue'
import Hinweis from '@/components/UIComponents/Hinweis.vue'
import { loggedInAccount } from '@/composables/useAuthentication'
import { useSpeichern } from '@/composables/useSpeichern'
import GeldZaehlen from './GeldZaehlen.vue'
import SummenListe from './SummenListe.vue'

const { veranstaltungId, soll, datum } = defineProps<{ veranstaltungId: string; soll: number; datum: Date }>()
const emit = defineEmits<{ close: [] }>()

const stueck = ref<Record<string, number>>({})
const gezaehltVon = ref(loggedInAccount.value ? `${loggedInAccount.value.person.firstname} ${loggedInAccount.value.person.lastname}` : '')
const geprueftVon = ref('')
const gezaehlt = computed(() => zaehleGeld(stueck.value))
const differenz = computed(() => gezaehlt.value - soll)

const { mutate: speichern, isPending } = useSpeichern(
  () =>
    apiClient.finanzen.kasseZaehlen.mutate({
      veranstaltungId,
      datum,
      stueck: stueck.value,
      soll,
      gezaehltVon: gezaehltVon.value,
      geprueftVon: geprueftVon.value,
    }),
  { laedt: [['finanzen']], erfolg: 'Zählung gespeichert', fehler: 'Die Zählung konnte nicht gespeichert werden.', danach: () => emit('close') }
)
</script>

<template>
  <FormDialog
    breit
    title="Kasse zählen"
    :description="dayjs(datum).format('dddd, D. MMMM')"
    action="Zählung abschließen"
    :saving="isPending"
    @submit="speichern()"
    @close="emit('close')"
  >
    <GeldZaehlen v-model="stueck" />
    <div class="rounded-xl bg-slate-50 px-4 py-1.5 dark:bg-slate-800">
      <SummenListe
        :zeilen="[
          { name: 'Gezählt', wert: formatCent(gezaehlt), gross: true },
          { name: 'Soll laut Kassenbuch', wert: formatCent(soll) },
          { name: 'Differenz', wert: formatCent(differenz, { vorzeichen: true }), farbe: differenz === 0 ? 'gut' : 'schlecht' },
        ]"
      />
    </div>
    <Hinweis :art="differenz === 0 ? 'gut' : 'warnung'">
      {{ differenz === 0 ? 'Die Kasse stimmt' : 'Der Unterschied wird als Kassendifferenz gebucht.' }}
    </Hinweis>
    <div class="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
      <BasicInput
        v-model="gezaehltVon"
        label="Gezählt von"
        :maxlength="100"
        required
      />
      <BasicInput
        v-model="geprueftVon"
        label="Geprüft von"
        placeholder="Zweite Person"
        :maxlength="100"
        required
      />
    </div>
  </FormDialog>
</template>
