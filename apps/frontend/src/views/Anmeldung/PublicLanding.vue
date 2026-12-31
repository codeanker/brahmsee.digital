<script setup lang="ts">
import KontoSeite from '@/components/LayoutComponents/KontoSeite.vue'
import MarketingSeite from '@/components/oeffentlich/MarketingSeite.vue'
import { useHelleSeite } from '@/composables/useHelleSeite'
import { useOeffentlicheAusschreibung } from '@/composables/useOeffentlicheAusschreibung'

useHelleSeite()
const { ausschreibung, isError } = useOeffentlicheAusschreibung()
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
