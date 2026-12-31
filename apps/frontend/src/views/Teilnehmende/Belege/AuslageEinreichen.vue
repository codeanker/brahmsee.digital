<script setup lang="ts">
import { dayjs } from '@codeanker/helpers'
import { ValidateForm } from '@codeanker/validation'
import { PaperAirplaneIcon, TrashIcon } from '@heroicons/vue/24/outline'
import { useQueryClient } from '@tanstack/vue-query'
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import { apiClient } from '@/api'
import BasicDatepicker from '@/components/BasicInputs/BasicDatepicker.vue'
import BasicInput from '@/components/BasicInputs/BasicInput.vue'
import BasicSelect from '@/components/BasicInputs/BasicSelect.vue'
import GeldFeld from '@/components/BasicInputs/GeldFeld.vue'
import BelegBild from '@/components/Belege/BelegBild.vue'
import Button from '@/components/UIComponents/Button.vue'
import ConfirmDialog from '@/components/UIComponents/ConfirmDialog.vue'
import Loading from '@/components/UIComponents/Loading.vue'
import NichtGefunden from '@/components/UIComponents/NichtGefunden.vue'
import PageHeader from '@/components/UIComponents/PageHeader.vue'
import SchrittFuss from '@/components/UIComponents/SchrittFuss.vue'
import SchrittKopf from '@/components/UIComponents/SchrittKopf.vue'
import { loggedInAccount } from '@/composables/useAuthentication'
import { useRouteTitle } from '@/composables/useRouteTitle'
import { useSpeichern } from '@/composables/useSpeichern'
import { alsTag } from '@/helpers/rollenzeitraum'
import KontoAngabe from '../KontoAngabe.vue'
import { useEigeneBelege } from './useEigeneBelege'

/** Aus einem gesammelten Beleg wird eine Auslage, die noch geprüft wird */
const { setTitle } = useRouteTitle()
setTitle('Auslage einreichen')

const route = useRoute()
const router = useRouter()
const { data, veranstaltungen } = useEigeneBelege()
const beleg = computed(() => data.value?.belege.find(({ id, stand }) => id === route.params.belegId && stand === 'GESAMMELT'))

type Form = { betrag: number | null; datum: Date | undefined; betreff: string; veranstaltungId: string | undefined }
const form = ref<Form>()
watch(
  beleg,
  (neu) => {
    if (!neu || form.value) return
    // Ohne Angabe liegt die Veranstaltung am nächsten, die noch nicht lange vorbei ist
    const kommende = veranstaltungen.value.filter(({ ende }) => dayjs(ende).isAfter(dayjs().subtract(3, 'month')))
    form.value = {
      betrag: neu.betrag,
      datum: undefined,
      betreff: neu.betreff ?? '',
      veranstaltungId: neu.veranstaltungId ?? (kommende.at(-1) ?? veranstaltungen.value[0])?.id,
    }
  },
  { immediate: true }
)
const veranstaltung = computed(() => veranstaltungen.value.find(({ id }) => id === form.value?.veranstaltungId))
const person = computed(() => [loggedInAccount.value?.person.firstname, loggedInAccount.value?.person.lastname].join(' '))

const zurueck = () => router.push({ name: 'Meine Belege' })
// Neu geladen wird erst auf der Liste, hier gäbe es den Beleg danach nicht mehr
const queryClient = useQueryClient()
function fertig() {
  void queryClient.invalidateQueries({ queryKey: ['finanzen', 'eigene'], refetchType: 'none' })
  void zurueck()
}
const { mutate: einreichen, isPending } = useSpeichern(
  () => {
    const { betrag, datum, betreff, veranstaltungId } = form.value!
    return apiClient.finanzen.auslageEinreichen.mutate({
      belegId: beleg.value!.id,
      veranstaltungId: veranstaltungId!,
      betrag: betrag ?? 0,
      datum: alsTag(datum)!,
      betreff,
    })
  },
  { laedt: [], erfolg: 'Auslage eingereicht', fehler: 'Die Auslage konnte nicht eingereicht werden.', danach: fertig }
)
const { mutate: loeschen } = useSpeichern(() => apiClient.finanzen.eigenerBelegRemove.mutate({ id: beleg.value!.id }), {
  laedt: [],
  erfolg: 'Beleg gelöscht',
  fehler: 'Der Beleg konnte nicht gelöscht werden.',
  danach: fertig,
})
</script>

<template>
  <Loading v-if="!data" />
  <NichtGefunden v-else-if="!beleg || !form" />
  <ValidateForm
    v-else
    class="schritt-seite"
    @submit="einreichen()"
  >
    <SchrittKopf
      class="mb-5"
      titel="Auslage einreichen"
      :text="veranstaltung?.name"
      zurueck="Zurück zu meinen Belegen"
      @zurueck="zurueck"
    />
    <PageHeader
      class="max-md:hidden"
      title="Auslage einreichen"
      description="Du bekommst das Geld zurück, sobald die Auslage geprüft ist."
    />
    <div class="grid max-w-5xl grid-cols-1 items-start gap-5 md:grid-cols-2">
      <BelegBild
        class="h-[222px] rounded-xl md:h-[420px]"
        :datei="beleg.datei"
      />
      <div class="flex min-w-0 flex-col gap-4">
        <div class="grid grid-cols-2 gap-3">
          <GeldFeld
            v-model="form.betrag"
            label="Betrag"
            required
          />
          <BasicDatepicker
            v-model="form.datum"
            label="Datum"
            text-input
            required
            :enable-time-picker="false"
          />
        </div>
        <BasicInput
          v-model="form.betreff"
          label="Wofür?"
          placeholder="z.B. Bahnfahrt zum Vorbereitungstreffen"
          :maxlength="200"
          required
        />
        <BasicSelect
          v-if="veranstaltungen.length > 1"
          v-model="form.veranstaltungId"
          label="Veranstaltung"
          :options="veranstaltungen.map(({ id, name }) => ({ value: id, label: name }))"
          required
        />
        <KontoAngabe
          titel="Geld zurück an"
          :konto="data.konto"
          :person="person"
        />
        <div class="mt-1 flex flex-wrap items-center gap-2">
          <Button
            type="submit"
            class="flex items-center max-md:hidden"
            :disabled="isPending || !data.konto"
          >
            <PaperAirplaneIcon class="size-5" />
            <span>Einreichen</span>
          </Button>
          <ConfirmDialog
            title="Beleg löschen?"
            description="Das Foto ist danach weg."
            action="Löschen"
            @confirm="loeschen()"
          >
            <Button
              color="danger-outline"
              class="flex items-center max-md:mb-5"
            >
              <TrashIcon class="size-5" />
              <span>Beleg löschen</span>
            </Button>
          </ConfirmDialog>
        </div>
      </div>
    </div>
    <SchrittFuss>
      <Button
        type="submit"
        class="flex items-center"
        gross
        full
        :disabled="isPending || !data.konto"
      >
        <PaperAirplaneIcon class="size-5" />
        <span>Einreichen</span>
      </Button>
    </SchrittFuss>
  </ValidateForm>
</template>
