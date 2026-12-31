<script setup lang="ts">
import { useElementSize } from '@vueuse/core'
import { computed, ref, useTemplateRef } from 'vue'

import Card from '@/components/UIComponents/Card.vue'
import Loading from '@/components/UIComponents/Loading.vue'
import Umschalter from '@/components/UIComponents/Umschalter.vue'

/** Fertige E-Mail, verkleinert auf die Breite der Karte */
const {
  html,
  start = 'smartphone',
  fehler = undefined,
} = defineProps<{
  html?: string
  beschreibung?: string
  start?: 'rechner' | 'smartphone'
  /** Steht statt der Vorschau da, wenn der Server sie nicht bauen kann */
  fehler?: string
}>()

const breiten = { rechner: 660, smartphone: 375 }
const ansicht = ref<keyof typeof breiten>(start)
const { width } = useElementSize(useTemplateRef<HTMLElement>('flaeche'))
const hoehe = ref(600)
const faktor = computed(() => Math.min(1, width.value / breiten[ansicht.value]))

// Links aus der E-Mail sollen nicht in der kleinen Vorschau aufgehen
const dokument = computed(() => html?.replace('<head>', '<head><base target="_blank">'))

const rahmen = useTemplateRef<HTMLIFrameElement>('rahmen')
function miss() {
  const body = rahmen.value?.contentDocument?.body
  if (body) hoehe.value = body.offsetHeight
}
/** Bilder kommen erst nach dem Text und machen die E-Mail länger */
function beobachte() {
  miss()
  const body = rahmen.value?.contentDocument?.body
  if (body) new ResizeObserver(miss).observe(body)
}
</script>

<template>
  <Card title="Vorschau">
    <template #aside>
      <Umschalter
        v-model="ansicht"
        label="Gerät"
        class="shrink-0"
        :optionen="[
          { wert: 'rechner', text: 'Rechner' },
          { wert: 'smartphone', text: 'Smartphone' },
        ]"
      />
    </template>
    <p
      v-if="beschreibung"
      class="-mt-1 mb-3 text-gray-500 [overflow-wrap:anywhere] dark:text-gray-400"
    >
      {{ beschreibung }}
    </p>
    <div
      ref="flaeche"
      class="overflow-hidden rounded-xl bg-slate-100"
    >
      <p
        v-if="fehler"
        class="mb-0 p-5 text-slate-700"
      >
        {{ fehler }}
      </p>
      <Loading
        v-else-if="!dokument"
        class="m-5"
      />
      <div
        v-else
        :style="{ height: `${hoehe * faktor}px` }"
      >
        <!-- Ohne Skripte. Die gleiche Herkunft braucht es nur, um die Höhe zu messen. -->
        <iframe
          ref="rahmen"
          :srcdoc="dokument"
          sandbox="allow-same-origin"
          title="Vorschau der E-Mail"
          class="mx-auto block origin-top-left border-0"
          :style="{
            width: `${breiten[ansicht]}px`,
            height: `${hoehe}px`,
            transform: `scale(${faktor})`,
            marginLeft: `${Math.max(0, (width - breiten[ansicht]) / 2)}px`,
          }"
          @load="beobachte"
        />
      </div>
    </div>
  </Card>
</template>
