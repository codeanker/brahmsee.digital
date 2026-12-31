<script setup lang="ts">
import KontoSeite from '@/components/LayoutComponents/KontoSeite.vue'
import MarketingSeite from '@/components/oeffentlich/MarketingSeite.vue'
import { useHelleSeite } from '@/composables/useHelleSeite'
import { useOeffentlicheAusschreibung } from '@/composables/useOeffentlicheAusschreibung'

const { ausschreibung, isError } = useOeffentlicheAusschreibung()
useHelleSeite(() => ausschreibung.value?.gestaltung.farbwelt)
</script>

<template>
  <main v-if="ausschreibung">
    <MarketingSeite :seite="ausschreibung" />
  </main>
  <KontoSeite
    v-else-if="isError"
    ohne-name
    title="Diese Seite gibt es nicht"
    description="Die Adresse ist falsch oder die Seite ist noch nicht veröffentlicht. Frag am besten bei deiner Gliederung nach."
  />
</template>
