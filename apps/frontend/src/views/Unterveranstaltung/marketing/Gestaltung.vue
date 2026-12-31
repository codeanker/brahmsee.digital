<script setup lang="ts">
import { ArrowUturnLeftIcon } from '@heroicons/vue/24/outline'
import { computed } from 'vue'

import BildAuswahl from '@/components/BasicInputs/BildAuswahl.vue'
import {
  farbpunkt,
  farbweltNamen,
  kachel,
  kachelSchlicht,
  stilNamen,
  werte,
  zeichnungNamen,
} from '@/components/oeffentlich/gestaltung'
import Button from '@/components/UIComponents/Button.vue'
import Card from '@/components/UIComponents/Card.vue'
import type { Marketingseite } from '@/composables/useMarketing'
import { gestaltungVon, type Entwurf } from './entwurf'

const { seite } = defineProps<{ seite: Marketingseite }>()
const entwurf = defineModel<Entwurf>({ required: true })

/** Was gerade gilt, eigene Auswahl oder Vorgabe */
const gestaltung = computed(() => gestaltungVon(seite, entwurf.value))
const schlicht = computed(() => gestaltung.value.seitenstil === 'SCHLICHT')

const stile = computed(() =>
  werte(stilNamen).map((wert) => ({
    wert,
    text: stilNamen[wert],
    bild: wert === 'SCHLICHT' ? kachelSchlicht : kachel(gestaltung.value),
  }))
)
const farbwelten = computed(() =>
  werte(farbweltNamen).map((farbwelt) => ({
    wert: farbwelt,
    text: farbweltNamen[farbwelt],
    ...(schlicht.value
      ? { punkt: farbpunkt(farbwelt) }
      : { bild: kachel({ farbwelt, zeichnung: gestaltung.value.zeichnung }) }),
  }))
)
const zeichnungen = computed(() =>
  werte(zeichnungNamen).map((zeichnung) => ({
    wert: zeichnung,
    text: zeichnungNamen[zeichnung],
    bild: kachel({ farbwelt: gestaltung.value.farbwelt, zeichnung }),
  }))
)

const vorgabe = computed(() => {
  const { seitenstil, farbwelt, zeichnung } = seite.gestaltungVorgabe
  const farbe = farbweltNamen[farbwelt]
  return seitenstil === 'SCHLICHT' ? `Schlicht, ${farbe}` : `Gezeichnet, ${farbe} und ${zeichnungNamen[zeichnung]}`
})
const eigene = computed(() => !!(entwurf.value.seitenstil || entwurf.value.farbwelt || entwurf.value.zeichnung))
const zuruecksetzen = () => Object.assign(entwurf.value, { seitenstil: null, farbwelt: null, zeichnung: null })
</script>

<template>
  <Card
    title="Stil"
    description="„Schlicht“ zeigt eure Fotos auf weißem Grund, ohne Zeichnungen."
  >
    <BildAuswahl
      :model-value="gestaltung.seitenstil"
      label="Stil"
      :spalten="2"
      :optionen="stile"
      @update:model-value="(wert) => (entwurf.seitenstil = wert)"
    />
  </Card>
  <Card
    title="Farbwelt"
    description="Färbt Zeichnung, Flächen und Knöpfe. Bei „Schlicht“ nur Knöpfe und Links."
  >
    <BildAuswahl
      :model-value="gestaltung.farbwelt"
      label="Farbwelt"
      :spalten="3"
      :optionen="farbwelten"
      @update:model-value="(wert) => (entwurf.farbwelt = wert)"
    />
  </Card>
  <Card
    v-if="!schlicht"
    title="Zeichnung"
    description="Steht im Kopfbereich und am Ende der Seite."
  >
    <BildAuswahl
      :model-value="gestaltung.zeichnung"
      label="Zeichnung"
      :spalten="3"
      :optionen="zeichnungen"
      @update:model-value="(wert) => (entwurf.zeichnung = wert)"
    />
  </Card>
  <Card title="Vorgabe des Landesverbands">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <span>{{ vorgabe }}</span>
      <Button
        color="outline"
        class="flex items-center"
        :disabled="!eigene"
        @click="zuruecksetzen"
      >
        <ArrowUturnLeftIcon class="size-5" />
        <span>Zurücksetzen</span>
      </Button>
    </div>
  </Card>
</template>
