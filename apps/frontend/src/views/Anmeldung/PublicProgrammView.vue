<script setup lang="ts">
import { PrinterIcon } from '@heroicons/vue/24/outline'
import { useQuery } from '@tanstack/vue-query'
import { computed } from 'vue'
import { useRoute } from 'vue-router'

import { apiClient } from '@/api'
import KontoSeite from '@/components/LayoutComponents/KontoSeite.vue'
import OeffentlicheSeite from '@/components/oeffentlich/OeffentlicheSeite.vue'
import SeitenFuss from '@/components/oeffentlich/SeitenFuss.vue'
import ProgrammListe from '@/components/ProgrammListe.vue'
import Button from '@/components/UIComponents/Button.vue'
import { formatZeitraum } from '@/helpers/formatZeitraum'

const route = useRoute()
const token = computed(() => route.params.publicReadToken as string)
const { data: veranstaltung, isError } = useQuery({
  queryKey: ['oeffentlich', 'programm', token],
  queryFn: () => apiClient.veranstaltung.publicGet.query(token.value),
  retry: false,
})
const drucken = () => window.print()
</script>

<template>
  <KontoSeite
    v-if="isError"
    ohne-name
    title="Dieses Programm gibt es nicht"
    description="Bitte prüfe den Link oder frag beim Landesverband nach."
  />
  <OeffentlicheSeite
    v-else-if="veranstaltung"
    schmal
    schein
  >
    <template #aktion>
      <Button
        color="secondary"
        class="flex items-center print:hidden"
        @click="drucken"
      >
        <PrinterIcon class="size-5" />
        <span class="max-sm:sr-only">Drucken</span>
      </Button>
    </template>
    <main class="programm flex grow flex-col gap-6 max-lg:pb-6">
      <div>
        <h1 class="mb-0 text-[34px] font-[450] leading-[42px] tracking-[-0.035em] lg:text-[46px] lg:leading-[54px]">
          Programm
        </h1>
        <p class="mb-0 text-[16px] text-slate-600 dark:text-gray-400 lg:text-[18px] lg:leading-7">
          {{ veranstaltung.name }}, {{ formatZeitraum(veranstaltung.beginn, veranstaltung.ende, false) }}
        </p>
      </div>
      <ProgrammListe :punkte="veranstaltung.programmPunkte" />
    </main>
    <SeitenFuss class="max-lg:pb-6" />
  </OeffentlicheSeite>
</template>

<style scoped lang="scss">
/* Das Raster dahinter soll nicht durch die Zeilen laufen */
.programm :deep(table) {
  @apply bg-white dark:bg-dark-primary;
}
</style>
