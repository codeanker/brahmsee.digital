<script setup lang="ts">
import { rechneBedarf, rechneBestand, summe } from '@codeanker/api'
import { ref } from 'vue'

import { apiClient } from '@/api'
import BasicDatepicker from '@/components/BasicInputs/BasicDatepicker.vue'
import BasicInput from '@/components/BasicInputs/BasicInput.vue'
import GeldFeld from '@/components/BasicInputs/GeldFeld.vue'
import Button from '@/components/UIComponents/Button.vue'
import ConfirmDialog from '@/components/UIComponents/ConfirmDialog.vue'
import FormDialog from '@/components/UIComponents/FormDialog.vue'
import { useSpeichern } from '@/composables/useSpeichern'
import Ergebnis from './Ergebnis.vue'
import MengenFelder from './MengenFelder.vue'
import type { Buchung, Tshirts } from './useTshirts'

const { tshirts, buchung } = defineProps<{
  tshirts: Tshirts
  /** Fehlt bei einer neuen Bestellung */
  buchung?: Buchung
}>()
const emit = defineEmits<{ close: [] }>()

const bedarf = rechneBedarf(tshirts.groessen, tshirts.gruppen)
const nachbestellung = !buchung && tshirts.buchungen.some(({ art }) => art === 'BESTELLUNG')
const andere = rechneBestand(
  tshirts.groessen,
  tshirts.gruppen,
  tshirts.buchungen.filter(({ id }) => id !== buchung?.id)
)
/** Was nach den übrigen Bestellungen noch fehlt */
const zeilen = bedarf.map(({ groesse, zusammen }, i) => {
  const fehlt = Math.max(0, zusammen - (andere[i]?.bestellt ?? 0))
  return { groesse, fehlt, hinweis: nachbestellung ? `fehlen ${fehlt}` : `Bedarf ${fehlt}` }
})

const form = ref({
  druckerei: buchung ? (buchung.druckerei ?? '') : (tshirts.angebot.druckerei ?? ''),
  betrag: buchung?.betrag ?? null,
  datum: buchung?.datum ?? new Date(),
  geliefertAm: buchung?.geliefertAm ?? null,
  mengen: buchung ? { ...buchung.mengen } : Object.fromEntries(zeilen.map(({ groesse, fehlt }) => [groesse.id, fehlt])),
})

const { mutate: speichern, isPending } = useSpeichern(
  () => apiClient.tshirt.bestellung.mutate({ veranstaltungId: tshirts.angebot.veranstaltungId, id: buchung?.id, ...form.value }),
  {
    laedt: [['tshirt']],
    erfolg: 'Bestellung gespeichert',
    fehler: 'Die Bestellung konnte nicht gespeichert werden.',
    danach: () => emit('close'),
  }
)
const { mutate: loeschen, isPending: loescht } = useSpeichern(
  () => apiClient.tshirt.buchungRemove.mutate({ veranstaltungId: tshirts.angebot.veranstaltungId, id: buchung!.id }),
  {
    laedt: [['tshirt']],
    erfolg: 'Bestellung gelöscht',
    fehler: 'Die Bestellung konnte nicht gelöscht werden.',
    danach: () => emit('close'),
  }
)
</script>

<template>
  <FormDialog
    breit
    :title="buchung ? 'Bestellung bearbeiten' : nachbestellung ? 'Nachbestellung eintragen' : 'Bestellte Menge eintragen'"
    :description="
      buchung
        ? undefined
        : nachbestellung
          ? 'Vorausgefüllt mit dem, was zum Bedarf noch fehlt.'
          : 'Vorausgefüllt mit dem Bedarf aus der Bestellliste. Trage ein, was du wirklich bestellt hast.'
    "
    :saving="isPending || loescht"
    :disabled="summe(form.mengen) === 0"
    @submit="speichern()"
    @close="emit('close')"
  >
    <div class="felder-zeile">
      <BasicInput
        v-model="form.druckerei"
        breite="kurz"
        label="Druckerei"
      />
      <GeldFeld
        v-model="form.betrag"
        label="Preis zusammen"
      />
      <BasicDatepicker
        v-model="form.datum"
        label="Bestellt am"
        required
        :enable-time-picker="false"
      />
      <BasicDatepicker
        v-model="form.geliefertAm"
        label="Geliefert am"
        placeholder="noch offen"
        :enable-time-picker="false"
      />
    </div>
    <MengenFelder
      v-model="form.mengen"
      titel="Bestellte Menge je Größe"
      :zeilen="zeilen"
    />
    <Ergebnis
      text="Insgesamt bestellt"
      :wert="`${summe(form.mengen)} Stück`"
    />
    <template
      v-if="buchung"
      #aktionen
    >
      <ConfirmDialog
        title="Bestellung löschen?"
        description="Die Menge wird vom Bestand abgezogen. Gibt es danach keine Bestellung mehr, lassen sich Größen wieder ändern."
        action="Löschen"
        @confirm="loeschen()"
      >
        <Button
          color="danger-outline"
          class="mr-auto"
          >Löschen</Button
        >
      </ConfirmDialog>
    </template>
  </FormDialog>
</template>
