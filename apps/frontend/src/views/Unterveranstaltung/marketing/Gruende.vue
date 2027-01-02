<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef } from 'vue'

import BasicInput from '@/components/BasicInputs/BasicInput.vue'
import BasicSwitch from '@/components/BasicInputs/BasicSwitch.vue'
import BasicTextArea from '@/components/BasicInputs/BasicTextArea.vue'
import BildAuswahl from '@/components/BasicInputs/BildAuswahl.vue'
import { farbklasse, grundZeichnungNamen, werte } from '@/components/oeffentlich/gestaltung'
import RundeZeichnung from '@/components/oeffentlich/RundeZeichnung.vue'
import Button from '@/components/UIComponents/Button.vue'
import Card from '@/components/UIComponents/Card.vue'
import type { Marketingseite } from '@/composables/useMarketing'
import { gestaltungVon, zeichnungenVon, type Entwurf } from './entwurf'

const { seite } = defineProps<{ seite: Marketingseite }>()
const entwurf = defineModel<Entwurf>({ required: true })

const gestaltung = computed(() => gestaltungVon(seite, entwurf.value))
const farben = computed(() => farbklasse(gestaltung.value.farbwelt))
/** Die schlichte Seite zeigt keine Zeichnungen, eine gespeicherte Auswahl bleibt erhalten */
const gezeichnet = computed(() => gestaltung.value.seitenstil === 'GEZEICHNET')
const zeichnungen = computed(() => zeichnungenVon(seite, entwurf.value))

/** Die Auswahl rechts gehört zu diesem Grund */
const gewaehlt = ref(0)
const auswahl = useTemplateRef<HTMLElement>('auswahl')
async function aendern(index: number) {
  gewaehlt.value = index
  await nextTick()
  auswahl.value?.querySelector<HTMLInputElement>('input:checked')?.focus()
}
</script>

<template>
  <div class="grid grid-cols-1 items-start gap-5 xl:grid-cols-detail">
    <div class="flex min-w-0 flex-col gap-5">
      <Card title="Überschrift">
        <div class="flex flex-col gap-4">
          <BasicInput
            v-model="entwurf.miscellaneousTitle"
            label="Überschrift"
            placeholder="Drei Gründe"
          />
          <BasicInput
            v-model="entwurf.miscellaneousSubtitle"
            label="Untertitel"
          />
        </div>
      </Card>
      <Card
        title="Drei Gründe"
        description="Ohne Überschrift erscheint ein Grund nicht."
      >
        <div class="flex flex-col divide-y divide-gray-200 dark:divide-gray-700">
          <div
            v-for="(grund, index) in entwurf.gruende"
            :key="index"
            class="flex items-start gap-[18px] py-[18px] first:pt-0 last:pb-0"
          >
            <div
              v-if="gezeichnet"
              class="flex shrink-0 flex-col items-center gap-2 pt-6"
            >
              <RundeZeichnung
                :zeichnung="zeichnungen[index]!"
                class="size-[84px]"
                :class="farben"
              />
              <Button
                color="outline"
                :aria-label="`Zeichnung zu Grund ${index + 1} ändern`"
                @click="aendern(index)"
                >Ändern</Button
              >
            </div>
            <div class="flex min-w-0 grow flex-col gap-3">
              <BasicInput
                v-model="grund.title"
                :label="`Grund ${index + 1}`"
                placeholder="z.B. Direkt am Wasser"
              />
              <BasicTextArea
                v-model="grund.content"
                :label="`Text zu Grund ${index + 1}`"
                :rows="2"
              />
            </div>
          </div>
        </div>
      </Card>
    </div>

    <div class="flex min-w-0 flex-col gap-5">
      <Card title="Sichtbarkeit">
        <BasicSwitch
          v-model="entwurf.miscellaneousVisible"
          label="Drei Gründe anzeigen"
        />
      </Card>
      <div
        v-if="gezeichnet"
        ref="auswahl"
      >
        <Card
          :title="`Zeichnung zu Grund ${gewaehlt + 1}`"
          description="Die Farben kommen aus der Farbwelt der Seite."
        >
          <BildAuswahl
            :model-value="zeichnungen[gewaehlt]!"
            :label="`Zeichnung zu Grund ${gewaehlt + 1}`"
            spalten="viele"
            :optionen="werte(grundZeichnungNamen).map((wert) => ({ wert, text: grundZeichnungNamen[wert] }))"
            @update:model-value="(wert) => (entwurf.gruende[gewaehlt]!.zeichnung = wert)"
          >
            <template #bild="{ wert }">
              <RundeZeichnung
                :zeichnung="wert"
                class="size-[60px]"
                :class="farben"
              />
            </template>
          </BildAuswahl>
        </Card>
      </div>
    </div>
  </div>
</template>
