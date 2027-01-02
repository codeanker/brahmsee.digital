<script setup lang="ts">
import { computed } from 'vue'

import BasicSelect from '@/components/BasicInputs/BasicSelect.vue'
import {
  farbpunkt,
  farbweltNamen,
  stilNamen,
  werte,
  zeichnungNamen,
  type Gestaltung,
} from '@/components/oeffentlich/gestaltung'
import Card from '@/components/UIComponents/Card.vue'
import type { VeranstaltungForm } from './veranstaltungForm'

const { nachArt } = defineProps<{
  /** Gilt für diese Art von Veranstaltung ohne eigene Auswahl */
  nachArt: Gestaltung
}>()
const form = defineModel<VeranstaltungForm>({ required: true })

// Das Auswahlfeld kennt kein `null`, der leere Eintrag steht für die Vorgabe der Art
const feld = <T extends 'seitenstil' | 'farbwelt' | 'zeichnung'>(name: T) =>
  computed({
    get: () => form.value[name] ?? '',
    set: (wert) => (form.value[name] = (wert || null) as VeranstaltungForm[T]),
  })
const farbwelt = feld('farbwelt')
const zeichnung = feld('zeichnung')
const seitenstil = computed({
  get: () => form.value.seitenstil ?? nachArt.seitenstil,
  set: (wert) => (form.value.seitenstil = wert),
})

const farbwelten = computed(() => [
  { value: '', label: `Nach Art (${farbweltNamen[nachArt.farbwelt]})`, dotClass: farbpunkt(nachArt.farbwelt) },
  ...werte(farbweltNamen).map((value) => ({ value, label: farbweltNamen[value], dotClass: farbpunkt(value) })),
])
const zeichnungen = computed(() => [
  { value: '', label: `Nach Art (${zeichnungNamen[nachArt.zeichnung]})` },
  ...werte(zeichnungNamen).map((value) => ({ value, label: zeichnungNamen[value] })),
])
</script>

<template>
  <Card
    title="Öffentliche Seite"
    description="Vorgabe für alle Ausschreibungen. Gliederungen können sie für ihre Seite ändern."
  >
    <div class="flex flex-col gap-4">
      <BasicSelect
        v-model="seitenstil"
        label="Stil"
        :options="werte(stilNamen).map((value) => ({ value, label: stilNamen[value] }))"
      />
      <BasicSelect
        v-model="farbwelt"
        label="Farbwelt"
        :options="farbwelten"
      />
      <BasicSelect
        v-model="zeichnung"
        label="Zeichnung"
        :options="zeichnungen"
      />
    </div>
  </Card>
</template>
