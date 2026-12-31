<script setup lang="ts">
import { computed, ref } from 'vue'

import { apiClient } from '@/api'
import BasicSelect from '@/components/BasicInputs/BasicSelect.vue'
import Card from '@/components/UIComponents/Card.vue'
import DatenListe from '@/components/UIComponents/DatenListe.vue'
import FormDialog from '@/components/UIComponents/FormDialog.vue'
import { useSpeichern } from '@/composables/useSpeichern'
import { MahlzeitTypeMapping, type RouterOutput } from '@codeanker/api'

/** Wo eine Person schläft und wann sie isst. Beides kommt aus der Planung für die ganze Gliederung. */
type Anmeldung = RouterOutput['anmeldung']['detail']
const { anmeldung } = defineProps<{ anmeldung: Anmeldung }>()
const emit = defineEmits<{ gespeichert: [] }>()

const offen = 'steht noch nicht fest'

const schlafplatz = computed(() => {
  if (!anmeldung.unterkunft) return undefined
  const { raumId, raeume } = anmeldung.unterkunft
  const raum = raeume.find(({ id }) => id === raumId)
  if (raum) return `${raum.unterkunft}, ${raum.name}`
  const haeuser = [...new Set(raeume.map(({ unterkunft }) => unterkunft))]
  if (haeuser.length === 0) return offen
  if (raeume.length === 1) return `${haeuser[0]}, ${raeume[0]!.name}`
  return `${haeuser.join(' oder ')}, Raum folgt`
})
const daten = computed(() => [
  ...(schlafplatz.value ? [{ name: 'Schlafplatz', wert: schlafplatz.value }] : []),
  ...(anmeldung.essen
    ? [
        { name: 'Essensort', wert: anmeldung.essen.ort ?? offen },
        ...anmeldung.essen.zeiten.map(({ type, zeit }) => ({ name: MahlzeitTypeMapping[type].human, wert: zeit ?? offen })),
      ]
    : []),
])
const titel = computed(() => {
  if (!anmeldung.essen) return 'Schlafplatz'
  return anmeldung.unterkunft ? 'Schlafplatz und Essenszeiten' : 'Essenszeiten'
})

// Die Auswahlliste kennt keinen leeren Wert
const keiner = 'keiner'
const bearbeitet = ref(false)
const raumId = ref(keiner)
const optionen = computed(() => [
  { value: keiner, label: 'Noch kein fester Raum' },
  ...(anmeldung.unterkunft?.raeume ?? []).map(({ id, name, unterkunft }) => ({ value: id, label: `${unterkunft}, ${name}` })),
])
function bearbeiten() {
  raumId.value = anmeldung.unterkunft?.raumId ?? keiner
  bearbeitet.value = true
}
const { mutate: speichern, isPending } = useSpeichern(
  () =>
    apiClient.unterbringung.schlafplatzPatch.mutate({
      anmeldungId: anmeldung.id,
      raumId: raumId.value === keiner ? null : raumId.value,
    }),
  {
    laedt: [],
    erfolg: 'Schlafplatz gespeichert',
    fehler: 'Der Schlafplatz konnte nicht gespeichert werden.',
    danach: () => {
      bearbeitet.value = false
      emit('gespeichert')
    },
  }
)
</script>

<template>
  <Card
    :title="titel"
    :description="`Vorgesehen für ${anmeldung.unterveranstaltung.type === 'CREW' ? 'die CREW' : anmeldung.unterveranstaltung.gliederung.name}`"
    :edit-label="anmeldung.darf.unterbringen && anmeldung.unterkunft ? 'Schlafplatz bearbeiten' : undefined"
    @edit="bearbeiten()"
  >
    <DatenListe :daten="daten" />
    <FormDialog
      v-if="bearbeitet"
      title="Schlafplatz"
      description="Zur Auswahl stehen die Räume, die für die Gliederung vorgesehen sind."
      :saving="isPending"
      @submit="speichern()"
      @close="bearbeitet = false"
    >
      <BasicSelect
        v-model="raumId"
        label="Raum"
        :options="optionen"
      />
      <p
        v-if="optionen.length === 1"
        class="mb-0"
      >
        Für die Gliederung ist noch kein Raum vorgesehen. Räume verteilst du unter „Unterbringung“.
      </p>
    </FormDialog>
  </Card>
</template>
