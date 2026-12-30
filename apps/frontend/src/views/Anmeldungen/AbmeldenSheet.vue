<script setup lang="ts">
import { computed, reactive, watch } from 'vue'

import { apiClient } from '@/api'
import BasicDatepicker from '@/components/BasicInputs/BasicDatepicker.vue'
import BasicInput from '@/components/BasicInputs/BasicInput.vue'
import BasicSelect from '@/components/BasicInputs/BasicSelect.vue'
import GeldFeld from '@/components/BasicInputs/GeldFeld.vue'
import FormSheet from '@/components/UIComponents/FormSheet.vue'
import RadioKarten from '@/components/UIComponents/RadioKarten.vue'
import type { AnmeldungDetail } from '@/composables/useAnmeldung'
import { useSpeichern } from '@/composables/useSpeichern'
import { alsTag } from '@/helpers/rollenzeitraum'
import { abmeldegruende, ERSATZPERSON, rechneAnspruch, zusammen } from '@codeanker/api'
import { formatCent, stornoWert, stornoZeitraum } from '@codeanker/helpers'

const { anmeldung } = defineProps<{ anmeldung: AnmeldungDetail }>()
const emit = defineEmits<{ close: []; gespeichert: [] }>()

type Grund = (typeof abmeldegruende)[number]
type Art = 'REGEL' | 'BETRAG' | 'KEIN'

const { angaben, regeln, abmeldegrund, begruendung, lauf } = anmeldung.abrechnung!
const { person, unterveranstaltung } = anmeldung
const name = `${person.firstname} ${person.lastname}`
/** Schon abgemeldet, hier ändern sich nur noch Tag, Grund und Betrag */
const abgemeldet = angaben.abgemeldetAm !== null
const frei = anmeldung.darf.stornoAendern

const heute = new Date()
const form = reactive({
  abgemeldetAm: angaben.abgemeldetAm ?? heute,
  grund: abmeldegruende.find((grund) => grund === abmeldegrund) as Grund | undefined,
  art: (angaben.stornoAbweichend === null ? 'REGEL' : angaben.stornoAbweichend === 0 ? 'KEIN' : 'BETRAG') as Art,
  betrag: angaben.stornoAbweichend || null,
  begruendung: angaben.stornoAbweichend === null ? '' : (begruendung ?? ''),
})

const ersatz = computed(() => regeln.stornoErsatzpersonFrei && form.grund === ERSATZPERSON)
if (frei) watch(ersatz, (ist) => (form.art = ist ? 'KEIN' : form.art === 'KEIN' ? 'REGEL' : form.art))

const storno = computed(() => (form.art === 'REGEL' ? null : form.art === 'KEIN' ? 0 : (form.betrag ?? 0)))
const anspruch = computed(() =>
  rechneAnspruch(
    { ...angaben, status: 'STORNIERT', abgemeldetAm: alsTag(form.abgemeldetAm) ?? heute, stornoAbweichend: storno.value },
    regeln
  )
)
const beitrag = angaben.beitragAbweichend ?? angaben.beitrag

const tageText = computed(() => {
  const tage = anspruch.value.tage ?? 0
  const bezug = regeln.stornoBezug === 'BEGINN' ? 'Beginn' : 'Meldeschluss'
  if (tage === 0) return `Am Tag, an dem ${regeln.stornoBezug === 'BEGINN' ? 'es losgeht' : 'Meldeschluss ist'}`
  return `${Math.abs(tage)} ${Math.abs(tage) === 1 ? 'Tag' : 'Tage'} ${tage > 0 ? 'vor' : 'nach'} ${bezug}`
})
const regelText = computed(() => {
  const tage = anspruch.value.tage ?? 0
  const wert = stornoWert(regeln, tage)
  const satz = regeln.stornoEinheit === 'PROZENT' ? `${wert} % von ${formatCent(beitrag)}` : `${formatCent(wert)}, höchstens der Beitrag`
  return `${stornoZeitraum(regeln, tage)}: ${satz}`
})
const arten = computed<{ value: Art; label: string; description: string; wert: string }[]>(() => [
  { value: 'REGEL', label: 'Nach Regel', description: regelText.value, wert: formatCent(anspruch.value.nachRegel) },
  { value: 'BETRAG', label: 'Eigener Betrag', description: 'weicht von der Regel ab', wert: form.betrag === null ? '' : formatCent(form.betrag) },
  { value: 'KEIN', label: 'Kein Storno', description: 'zum Beispiel mit Ersatzperson', wert: formatCent(0) },
])

const zeilen = computed(() => [
  { name: 'Teilnahmebeitrag', wert: 'entfällt' },
  { name: 'Storno', wert: formatCent(anspruch.value.storno) },
  ...(angaben.tshirtBestellt && angaben.tshirtPreis > 0
    ? [{ name: 'T-Shirt, schon bestellt', wert: anspruch.value.tshirt > 0 ? formatCent(anspruch.value.tshirt) : 'entfällt' }]
    : []),
])

const { mutate: speichern, isPending } = useSpeichern(
  async () => {
    const input = {
      anmeldungId: anmeldung.id,
      abmeldung: {
        abgemeldetAm: alsTag(form.abgemeldetAm)!,
        grund: form.grund!,
        storno: storno.value,
        begruendung: form.art === 'REGEL' ? '' : form.begruendung,
      },
    }
    if (abgemeldet) await apiClient.anmeldung.abmeldungPatch.mutate(input)
    else await apiClient.anmeldung.verwaltungStorno.mutate(input)
  },
  {
    laedt: [['abrechnung'], ['finanzen'], ['tshirt'], ['crew'], ['verpflegung'], ['unterbringung']],
    erfolg: abgemeldet ? 'Storno gespeichert' : `${name} ist abgemeldet.`,
    fehler: 'Die Abmeldung hat nicht geklappt.',
    danach: () => {
      emit('gespeichert')
      emit('close')
    },
  }
)
</script>

<template>
  <FormSheet
    :title="abgemeldet ? `Storno von ${name}` : `${name} abmelden`"
    :description="`${unterveranstaltung.gliederung.name}, ${unterveranstaltung.veranstaltung.name}`"
    :action="abgemeldet ? 'Speichern' : 'Abmelden'"
    :saving="isPending"
    @submit="speichern()"
    @close="emit('close')"
  >
    <div class="grid gap-x-3.5 gap-y-5 sm:grid-cols-2">
      <div>
        <BasicDatepicker
          v-model="form.abgemeldetAm"
          label="Abgemeldet am"
          text-input
          required
          :disabled="!frei"
          :disabled-dates="{ from: heute }"
        />
        <p class="mb-0 mt-1.5 text-sm text-slate-600 dark:text-gray-400">{{ tageText }}</p>
      </div>
      <BasicSelect
        v-model="form.grund"
        label="Grund"
        placeholder="Bitte wählen"
        required
        :options="abmeldegruende.map((grund) => ({ value: grund, label: grund }))"
      />
    </div>

    <template v-if="frei">
      <RadioKarten
        v-model="form.art"
        label="Storno auf den Teilnahmebeitrag"
        :options="arten"
      />
      <div
        v-if="form.art !== 'REGEL'"
        class="grid gap-x-3.5 gap-y-5"
        :class="{ 'sm:grid-cols-[135px_minmax(0,1fr)]': form.art === 'BETRAG' }"
      >
        <GeldFeld
          v-if="form.art === 'BETRAG'"
          v-model="form.betrag"
          label="Betrag"
          required
        />
        <BasicInput
          v-model="form.begruendung"
          label="Begründung"
          :required="regeln.stornoBegruendung && !(ersatz && form.art === 'KEIN')"
        />
      </div>
    </template>

    <div>
      <dl class="mb-0">
        <div
          v-for="zeile in zeilen"
          :key="zeile.name"
          class="flex justify-between gap-3 border-t border-gray-200 py-2.5 dark:border-gray-700"
        >
          <dt class="font-normal">{{ zeile.name }}</dt>
          <dd class="mb-0 font-semibold tabular-nums">{{ zeile.wert }}</dd>
        </div>
        <div class="flex justify-between gap-3 border-t border-gray-200 py-2.5 text-lg dark:border-gray-700">
          <dt class="font-normal">Zu berechnen</dt>
          <dd class="mb-0 font-semibold tabular-nums">{{ formatCent(zusammen(anspruch)) }}</dd>
        </div>
      </dl>
      <p class="mb-0 mt-3 text-slate-600 dark:text-gray-400">
        <template v-if="lauf">
          Die Person steht schon im {{ lauf.nummer }}. Abrechnungslauf. Der Unterschied geht in den nächsten Lauf.
        </template>
        <template v-else>Der Betrag geht in den nächsten Abrechnungslauf und lässt sich dort bis zum Festschreiben ändern.</template>
      </p>
      <p
        v-if="!frei"
        class="mb-0 mt-3 text-slate-600 dark:text-gray-400"
      >
        {{ regelText }}. Einen anderen Tag oder Betrag trägt die Veranstaltungsleitung ein.
      </p>
      <p
        v-if="!abgemeldet"
        class="mb-0 mt-3 text-slate-600 dark:text-gray-400"
      >
        {{ name }} bekommt eine E-Mail, der Platz wird frei.
      </p>
    </div>
  </FormSheet>
</template>
