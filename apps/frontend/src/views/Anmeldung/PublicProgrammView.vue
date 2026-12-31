<script setup lang="ts">
import { ArrowLeftIcon, PrinterIcon } from '@heroicons/vue/24/outline'
import { useQuery } from '@tanstack/vue-query'
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import { apiClient } from '@/api'
import KontoSeite from '@/components/LayoutComponents/KontoSeite.vue'
import AnmeldeRahmen from '@/components/oeffentlich/AnmeldeRahmen.vue'
import SeitenFuss from '@/components/oeffentlich/SeitenFuss.vue'
import ProgrammListe from '@/components/ProgrammListe.vue'
import Button from '@/components/UIComponents/Button.vue'
import { useHelleSeite } from '@/composables/useHelleSeite'
import { formatZeitraum } from '@/helpers/formatZeitraum'

const route = useRoute()
const token = computed(() => route.params.publicReadToken as string)
const { data: veranstaltung, isError } = useQuery({
  queryKey: ['oeffentlich', 'programm', token],
  queryFn: () => apiClient.veranstaltung.publicGet.query(token.value),
  retry: false,
})
useHelleSeite(() => veranstaltung.value?.gestaltung.farbwelt)
const router = useRouter()
/** Nur wer von der Marketingseite kommt, kann zurück, nicht über den geteilten Link */
const kannZurueck = Boolean(router.options.history.state.back)
const drucken = () => window.print()
</script>

<template>
  <KontoSeite
    v-if="isError"
    ohne-name
    title="Dieses Programm gibt es nicht"
    description="Bitte prüfe den Link oder frag beim Landesverband nach."
  />
  <AnmeldeRahmen
    v-else-if="veranstaltung"
    :gestaltung="veranstaltung.gestaltung"
    mittel
  >
    <template #aktion>
      <Button
        class="flex items-center"
        gross
        rund
        @click="drucken"
      >
        <PrinterIcon class="size-5" />
        <span class="max-sm:sr-only">Drucken</span>
      </Button>
    </template>
    <!-- Am Smartphone steht bei „Gezeichnet“ die Zeichnung statt der Leiste -->
    <template
      v-if="veranstaltung.gestaltung.seitenstil === 'GEZEICHNET'"
      #kopf
    >
      <button
        v-if="kannZurueck"
        type="button"
        class="flex size-11 items-center justify-center rounded-full bg-white"
        aria-label="Zurück"
        @click="router.back()"
      >
        <ArrowLeftIcon class="size-[22px]" />
      </button>
      <Button
        color="outline"
        class="ml-auto flex items-center"
        rund
        @click="drucken"
      >
        <PrinterIcon class="size-5" />
        <span>Drucken</span>
      </Button>
    </template>

    <div>
      <h1 class="mb-0 text-[40px] font-bold leading-[46px] tracking-[-0.03em] max-md:text-[29px] max-md:leading-[35px]">
        Programm
      </h1>
      <p class="mb-0 mt-1 text-[18px] leading-[27px] text-gray-600 max-md:text-[16px] max-md:leading-[25px]">
        {{ veranstaltung.name
        }}<span class="max-md:hidden print:inline"
          >, {{ formatZeitraum(veranstaltung.beginn, veranstaltung.ende, false) }}</span
        >
      </p>
    </div>
    <!-- Smartphone: ein Tag wie auf der Marketingseite. Ab Tablet und auf Papier die Tabelle. -->
    <div class="grow [container:seite/inline-size] print:hidden md:hidden">
      <ProgrammListe
        :punkte="veranstaltung.programmPunkte"
        :darstellung="veranstaltung.gestaltung.seitenstil === 'SCHLICHT' ? 'schlicht' : 'gezeichnet'"
      />
    </div>
    <div class="hidden grow print:block md:block [&_td:first-child]:whitespace-nowrap">
      <ProgrammListe :punkte="veranstaltung.programmPunkte" />
    </div>
    <SeitenFuss class="border-t border-gray-200 pt-4 max-md:pb-6" />
  </AnmeldeRahmen>
</template>
