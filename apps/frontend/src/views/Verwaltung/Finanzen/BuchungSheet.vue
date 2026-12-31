<script setup lang="ts">
import { istIban } from '@codeanker/api'
import { formatCent, formatDate } from '@codeanker/helpers'
import { computed, ref } from 'vue'

import { apiClient } from '@/api'
import BasicInput from '@/components/BasicInputs/BasicInput.vue'
import BasicTextArea from '@/components/BasicInputs/BasicTextArea.vue'
import Button from '@/components/UIComponents/Button.vue'
import ConfirmDialog from '@/components/UIComponents/ConfirmDialog.vue'
import DatenListe from '@/components/UIComponents/DatenListe.vue'
import FormSheet from '@/components/UIComponents/FormSheet.vue'
import Hinweis from '@/components/UIComponents/Hinweis.vue'
import Sheet from '@/components/UIComponents/Sheet.vue'
import UserLogo from '@/components/UIComponents/UserLogo.vue'
import { useSpeichern } from '@/composables/useSpeichern'
import BelegBild from '@/components/Belege/BelegBild.vue'
import { alsEingabe, leereBuchung } from './buchungForm'
import BuchungFelder from './BuchungFelder.vue'
import PostenBalken from './PostenBalken.vue'
import { useFinanzen, useFinanzrechte, zahlwegNamen, type Buchung } from './useFinanzen'

/** Eine Auslage prüfen oder eine Buchung ansehen */
const { buchung } = defineProps<{ buchung: Buchung }>()
const emit = defineEmits<{ close: [] }>()

const { bearbeitbar, freigebbar } = useFinanzrechte()
const { data: finanzen } = useFinanzen('get', { nebenbei: true })

const prueft = computed(() => buchung.stand === 'ZU_PRUEFEN' && freigebbar.value)
const form = ref(
  leereBuchung({
    betreff: buchung.betreff,
    betrag: buchung.betrag,
    umsatzsteuer: buchung.umsatzsteuer ?? 'keine',
    datum: buchung.datum,
    postenId: buchung.posten?.id ?? '',
    zahlweg: buchung.zahlweg,
  })
)
const posten = computed(() => finanzen.value?.bereiche.flatMap((bereich) => bereich.posten).find(({ id }) => id === form.value.postenId))

const laedt = [['finanzen']]
const danach = () => emit('close')
const { mutate: buchen, isPending: bucht } = useSpeichern(
  () => apiClient.finanzen.auslageBuchen.mutate({ id: buchung.id, ...alsEingabe(form.value) }),
  { laedt, erfolg: 'Auslage gebucht', fehler: 'Die Auslage konnte nicht gebucht werden.', danach }
)
const lehntAb = ref(false)
const grund = ref('')
const { mutate: ablehnen, isPending: sendetAb } = useSpeichern(
  () => apiClient.finanzen.auslageAblehnen.mutate({ id: buchung.id, grund: grund.value }),
  { laedt, erfolg: 'Auslage abgelehnt', fehler: 'Die Auslage konnte nicht abgelehnt werden.', danach }
)
const { mutate: aufheben, isPending: hebtAuf } = useSpeichern(() => apiClient.finanzen.gegenbuchung.mutate({ id: buchung.id }), {
  laedt,
  erfolg: 'Gegenbuchung eingetragen',
  fehler: 'Die Gegenbuchung konnte nicht eingetragen werden.',
  danach,
})

const { data: konto, mutate: zeigeIban, isPending: laedtIban } = useSpeichern(
  () => apiClient.finanzen.iban.mutate({ id: buchung.id }),
  { laedt: [], fehler: 'Die Kontonummer konnte nicht geladen werden.' }
)
const iban = ref('')
const inhaber = ref(buchung.person ? `${buchung.person.firstname} ${buchung.person.lastname}` : '')
const { mutate: setzeIban, isPending: speichertIban } = useSpeichern(
  () => apiClient.finanzen.ibanSetzen.mutate({ id: buchung.id, iban: iban.value, kontoinhaber: inhaber.value }),
  { laedt, erfolg: 'Konto gespeichert', fehler: 'Das Konto konnte nicht gespeichert werden.' }
)

const erstattung = computed(() => buchung.zahlweg === 'AUSGELEGT' && buchung.person !== null)
const kontoFehlt = computed(() => erstattung.value && !buchung.hatIban && !buchung.ausgezahlt && buchung.stand !== 'ABGELEHNT' && !buchung.aufgehoben)
const titel = computed(() => (prueft.value ? (lehntAb.value ? 'Auslage ablehnen' : 'Beleg prüfen') : buchung.betreff))
const eingereicht = computed(() => `Eingereicht am ${formatDate(buchung.createdAt)}${buchung.von ? ` von ${buchung.von}` : ''}`)
const daten = computed(() =>
  [
    { name: buchung.richtung === 'AUSGABE' ? 'Ausgabe' : 'Einnahme', wert: formatCent(buchung.betrag) },
    { name: 'Umsatzsteuer', wert: buchung.umsatzsteuer === null ? '' : `${buchung.umsatzsteuer} %` },
    { name: 'Datum', wert: formatDate(buchung.datum) },
    { name: buchung.richtung === 'AUSGABE' ? 'An' : 'Von', wert: buchung.gegenueber },
    { name: 'Posten', wert: buchung.posten?.name ?? '' },
    { name: 'Bezahlt über', wert: zahlwegNamen[buchung.zahlweg] },
    { name: 'Nr. im Kassenbuch', wert: buchung.kassennummer?.toString() ?? '' },
    { name: 'Eingetragen', wert: [buchung.von, formatDate(buchung.createdAt)].filter(Boolean).join(', ') },
    { name: 'Geprüft', wert: buchung.geprueftAm ? [buchung.geprueftVon, formatDate(buchung.geprueftAm)].filter(Boolean).join(', ') : '' },
    { name: 'Erstattung', wert: !erstattung.value || buchung.stand !== 'GEBUCHT' ? '' : buchung.ausgezahlt ? 'ausgezahlt' : 'steht noch aus' },
  ].filter(({ wert }) => wert !== '')
)
</script>

<template>
  <FormSheet
    v-if="prueft"
    :title="titel"
    :description="eingereicht"
    :action="lehntAb ? 'Ablehnen' : form.zahlweg === 'AUSGELEGT' ? 'Buchen und erstatten' : 'Buchen'"
    :saving="bucht || sendetAb"
    @submit="lehntAb ? ablehnen() : buchen()"
    @close="lehntAb ? (lehntAb = false) : emit('close')"
  >
    <template v-if="lehntAb">
      <p class="mb-0">„{{ buchung.betreff }}“ über {{ formatCent(buchung.betrag) }} wird nicht erstattet. Die Begründung geht an {{ buchung.gegenueber }}.</p>
      <BasicTextArea
        v-model="grund"
        label="Begründung"
        :maxlength="500"
        required
      />
    </template>
    <template v-else>
      <BelegBild
        v-for="beleg in buchung.belege"
        :key="beleg.id"
        :datei="beleg"
        class="h-[215px] shrink-0 rounded-xl"
      />
      <Hinweis
        v-if="buchung.belege.length === 0"
        art="warnung"
        >Zu dieser Auslage gibt es keinen Beleg.</Hinweis
      >
      <BuchungFelder
        v-model="form"
        :bereiche="finanzen?.bereiche ?? []"
      />
      <div
        v-if="buchung.person"
        class="flex flex-wrap items-center gap-3 rounded-xl border border-gray-200 px-3.5 py-3 dark:border-gray-700"
      >
        <UserLogo
          :firstname="buchung.person.firstname"
          :lastname="buchung.person.lastname"
          :photo-id="buchung.person.photoId"
          :person-id="buchung.person.id"
          css-classes="size-9"
        />
        <span class="min-w-0 grow">
          <span class="block font-medium">{{ buchung.person.firstname }} {{ buchung.person.lastname }}</span>
          <span class="block text-sm text-slate-600 dark:text-gray-400">hat {{ formatCent(buchung.betrag) }} ausgelegt</span>
          <span
            v-if="konto?.iban"
            class="block break-all text-sm tabular-nums"
            >{{ konto.iban.replace(/(.{4})(?=.)/g, '$1 ') }}, {{ konto.kontoinhaber }}</span
          >
        </span>
        <button
          v-if="buchung.hatIban && !konto"
          type="button"
          class="font-medium text-primary-700 underline dark:text-primary-400"
          :disabled="laedtIban"
          @click="zeigeIban()"
        >
          IBAN anzeigen
        </button>
        <span
          v-else-if="!buchung.hatIban"
          class="text-sm text-orange-800 dark:text-yellow-300"
          >Konto fehlt noch</span
        >
      </div>
      <PostenBalken
        v-if="posten"
        :name="posten.name"
        :gebucht="posten.istAusgaben + (form.betrag ?? 0)"
        :plan="posten.planAusgaben"
      />
    </template>
    <template
      v-if="!lehntAb"
      #aktionen
    >
      <Button
        color="danger-outline"
        class="mr-auto"
        @click="lehntAb = true"
        >Ablehnen</Button
      >
    </template>
  </FormSheet>

  <Sheet
    v-else
    open
    :title="titel"
    :description="buchung.istGegenbuchung ? 'Gegenbuchung' : buchung.stand === 'ZU_PRUEFEN' ? 'Wird noch geprüft' : undefined"
    @update:open="emit('close')"
  >
    <div class="flex min-h-0 grow flex-col gap-5 overflow-y-auto px-7 pb-7 pt-2">
      <Hinweis
        v-if="buchung.stand === 'ABGELEHNT'"
        art="warnung"
        ><strong class="font-semibold">Abgelehnt:</strong> {{ buchung.ablehnungsgrund }}</Hinweis
      >
      <Hinweis
        v-else-if="buchung.aufgehoben"
        art="warnung"
        >Diese Buchung ist mit einer Gegenbuchung aufgehoben.</Hinweis
      >
      <BelegBild
        v-for="beleg in buchung.belege"
        :key="beleg.id"
        :datei="beleg"
        class="h-[320px] shrink-0 rounded-xl"
      />
      <Hinweis
        v-if="buchung.belegFehlt"
        art="warnung"
        >Zu dieser Buchung fehlt der Beleg. Lade ihn im Eingang hoch und ordne ihn dort zu.</Hinweis
      >
      <DatenListe :daten="daten" />
      <form
        v-if="kontoFehlt && freigebbar"
        class="flex flex-col gap-3.5 rounded-xl border border-gray-200 p-4 dark:border-gray-700"
        @submit.prevent="setzeIban()"
      >
        <p class="mb-0">Für die Erstattung fehlt das Konto.</p>
        <BasicInput
          v-model="inhaber"
          label="Kontoinhaber*in"
          :maxlength="70"
        />
        <BasicInput
          v-model="iban"
          label="IBAN"
          :maxlength="42"
        />
        <Button
          type="submit"
          class="self-start"
          :disabled="speichertIban || !istIban(iban) || inhaber.trim() === ''"
          >Konto speichern</Button
        >
      </form>
      <ConfirmDialog
        v-if="bearbeitbar && buchung.stand === 'GEBUCHT' && !buchung.aufgehoben && !buchung.istGegenbuchung && !buchung.ausgezahlt"
        title="Gegenbuchung eintragen?"
        :description="`„${buchung.betreff}“ über ${formatCent(buchung.betrag)} wird aufgehoben. Beide Buchungen bleiben sichtbar.`"
        action="Aufheben"
        @confirm="aufheben()"
      >
        <Button
          color="outline"
          class="self-start"
          :disabled="hebtAuf"
          >Mit Gegenbuchung aufheben</Button
        >
      </ConfirmDialog>
    </div>
  </Sheet>
</template>
