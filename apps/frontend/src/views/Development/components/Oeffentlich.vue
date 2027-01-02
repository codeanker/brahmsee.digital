<script setup lang="ts">
import AnmeldeRahmen from '@/components/oeffentlich/AnmeldeRahmen.vue'
import { farbklasse } from '@/components/oeffentlich/gestaltung'
import RundeZeichnung from '@/components/oeffentlich/RundeZeichnung.vue'
import SeitenZeichnung from '@/components/oeffentlich/SeitenZeichnung.vue'
import ComponentPreview from './ComponentPreview.vue'
</script>

<template>
  <ComponentPreview
    name="SeitenZeichnung"
    description="Große Zeichnung am unteren Rand einer öffentlichen Seite. Die Farben kommen aus der Farbwelt darüber, die Höhe von der Seite."
    props='motiv="ZELTLAGER | WASSER | HAUS | FEST | WOLKEN | STREIFEN"'
  >
    <div
      class="relative h-80 w-full overflow-hidden"
      :class="farbklasse('WALD')"
    >
      <SeitenZeichnung
        motiv="ZELTLAGER"
        class="inset-y-0"
      />
    </div>
  </ComponentPreview>
  <ComponentPreview
    name="RundeZeichnung"
    description="Kleine Zeichnung zu einem Grund."
    props='zeichnung="ZELT | SEE | RETTUNGSRING | …"'
  >
    <div
      class="flex flex-wrap gap-5"
      :class="farbklasse('KUESTE')"
    >
      <RundeZeichnung
        v-for="zeichnung in ['ZELT', 'SEE', 'RETTUNGSRING'] as const"
        :key="zeichnung"
        :zeichnung="zeichnung"
        class="size-24"
      />
    </div>
  </ComponentPreview>
  <ComponentPreview
    name="AnmeldeRahmen"
    description="Rahmen der öffentlichen Formulare mit Leiste, Karte und einem Platz rechts. Die Farbwelt setzt die Seite mit useHelleSeite."
    props=':gestaltung="{ seitenstil, farbwelt, zeichnung }" gliederung="…" schmal #aktion #kopf #seite'
  >
    <div
      class="h-[480px] w-full overflow-y-auto"
      :class="farbklasse('WALD')"
    >
      <AnmeldeRahmen
        :gestaltung="{ seitenstil: 'GEZEICHNET', farbwelt: 'WALD', zeichnung: 'ZELTLAGER' }"
        gliederung="Musterort"
      >
        <p>Hier steht das Formular.</p>
      </AnmeldeRahmen>
    </div>
  </ComponentPreview>
</template>
