<script setup lang="ts">
import { CalendarIcon, PrinterIcon } from '@heroicons/vue/24/outline'
import { computed, ref } from 'vue'

import ProgrammListe from '@/components/ProgrammListe.vue'
import VeranstaltungWahl from '@/components/ticket/VeranstaltungWahl.vue'
import Button from '@/components/UIComponents/Button.vue'
import Loading from '@/components/UIComponents/Loading.vue'
import PageHeader from '@/components/UIComponents/PageHeader.vue'
import { useRouteTitle } from '@/composables/useRouteTitle'
import { useTickets } from '@/composables/useTickets'
import { formatZeitraum } from '@/helpers/formatZeitraum'
import { programmAlsKalender, speichereDatei } from '@/helpers/kalender'

const { setTitle } = useRouteTitle()
setTitle('Programm')

const { veranstaltungen: gruppen, isPending } = useTickets()
const veranstaltungen = computed(() => gruppen.value.map((g) => g.veranstaltung))
const gewaehlt = ref<string>()
const veranstaltung = computed(
  () => veranstaltungen.value.find(({ id }) => id === gewaehlt.value) ?? veranstaltungen.value.at(0)
)

function inDenKalender() {
  if (!veranstaltung.value) return
  const { name, programmPunkte } = veranstaltung.value
  speichereDatei(`${name}.ics`, programmAlsKalender(name, programmPunkte), 'text/calendar;charset=utf-8')
}

const drucken = () => window.print()
</script>

<template>
  <Loading
    v-if="isPending"
    color="primary"
  />
  <template v-else>
    <PageHeader
      title="Programm"
      :description="
        veranstaltung
          ? `${veranstaltung.name}, ${formatZeitraum(veranstaltung.beginn, veranstaltung.ende, false)}`
          : 'Hier steht das Programm, sobald du für eine Veranstaltung angemeldet bist.'
      "
    >
      <div
        v-if="veranstaltung?.programmPunkte.length"
        class="hidden gap-2 print:hidden md:flex"
      >
        <Button
          color="secondary"
          class="flex items-center"
          @click="inDenKalender"
        >
          <CalendarIcon class="size-5" />
          <span>In den Kalender</span>
        </Button>
        <Button
          color="secondary"
          class="flex items-center"
          @click="drucken"
        >
          <PrinterIcon class="size-5" />
          <span>Drucken</span>
        </Button>
      </div>
    </PageHeader>
    <template v-if="veranstaltung">
      <VeranstaltungWahl
        :model-value="veranstaltung.id"
        :veranstaltungen="veranstaltungen"
        @update:model-value="gewaehlt = $event"
      />
      <ProgrammListe :punkte="veranstaltung.programmPunkte" />
      <Button
        v-if="veranstaltung.programmPunkte.length"
        color="secondary"
        class="mt-5 flex items-center print:hidden md:hidden"
        full
        @click="inDenKalender"
      >
        <CalendarIcon class="size-5" />
        <span>In den Kalender</span>
      </Button>
    </template>
  </template>
</template>
