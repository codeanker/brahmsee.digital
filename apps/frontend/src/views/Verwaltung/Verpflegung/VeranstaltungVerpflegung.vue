<script setup lang="ts">
import { CalendarDaysIcon, ChartBarIcon, Cog6ToothIcon, PrinterIcon } from '@heroicons/vue/24/outline'
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'

import Button from '@/components/UIComponents/Button.vue'
import ExportKnopf from '@/components/UIComponents/ExportKnopf.vue'
import Loading from '@/components/UIComponents/Loading.vue'
import PageHeader from '@/components/UIComponents/PageHeader.vue'
import RouteTabs from '@/components/UIComponents/RouteTabs.vue'
import { useDrucken } from '@/composables/useDrucken'
import { useRouteTitle } from '@/composables/useRouteTitle'
import { exportLink } from '@/helpers/exportLink'
import { mehrzahl } from '@/helpers/mehrzahl'
import Essensaushang from './Essensaushang.vue'
import Kuechenplan from './Kuechenplan.vue'
import OrteUndSchichten from './OrteUndSchichten.vue'
import { gesamt, tage } from './rechnen'
import { useVerpflegung } from './useVerpflegung'

const { setTitle } = useRouteTitle()
setTitle('Verpflegung')

const route = useRoute()
const { verpflegung, veranstaltungId, bearbeitbar } = useVerpflegung()
const { druckt, drucken } = useDrucken<'kueche' | 'aushang'>()
const stelltEin = ref(false)

const tabs = [
  { name: 'Auswertung für die Küche', icon: ChartBarIcon, to: { name: 'Verpflegung Auswertung' } },
  { name: 'Essensplanung', icon: CalendarDaysIcon, to: { name: 'Verpflegung Essensplanung' } },
]
const plant = computed(() => route.name === 'Verpflegung Essensplanung')
const beschreibung = computed(() => {
  if (!verpflegung.value) return undefined
  if (plant.value) {
    return bearbeitbar.value
      ? 'Wer isst wo und wann? Ein Klick auf ein Feld ordnet die Gliederung der Schicht zu.'
      : 'Wer isst wo und wann?'
  }
  const { personen } = gesamt(verpflegung.value)
  return `Gezählt ${personen === 1 ? 'wird die' : 'werden die'} ${mehrzahl(personen, 'bestätigte Person', 'bestätigten Personen')}.`
})
const gewaehlterTag = computed(() =>
  tage(verpflegung.value?.mahlzeiten ?? []).find(({ wert }) => plant.value && wert === route.query.tag)
)
</script>

<template>
  <div>
    <PageHeader
      title="Verpflegung"
      :description="beschreibung"
    >
      <template v-if="plant">
        <Button
          v-if="bearbeitbar"
          color="secondary"
          class="flex items-center"
          @click="stelltEin = true"
        >
          <Cog6ToothIcon class="size-5" />
          <span>Orte und Schichten</span>
        </Button>
        <Button
          class="flex items-center max-md:!hidden"
          :disabled="!verpflegung"
          @click="drucken('aushang')"
        >
          <PrinterIcon class="size-5" />
          <span>Aushang drucken</span>
        </Button>
      </template>
      <template v-else>
        <ExportKnopf :href="exportLink('sheet/kuechenliste', { veranstaltungId })" />
        <Button
          class="flex items-center max-md:!hidden"
          :disabled="!verpflegung"
          @click="drucken('kueche')"
        >
          <PrinterIcon class="size-5" />
          <span>Küchenplan drucken</span>
        </Button>
      </template>
    </PageHeader>
    <RouteTabs :tabs="tabs" />
    <Loading v-if="!verpflegung" />
    <RouterView
      v-else
      @einstellen="stelltEin = true"
    />

    <template v-if="verpflegung">
      <OrteUndSchichten
        v-if="stelltEin"
        :veranstaltung-id="veranstaltungId!"
        :verpflegung="verpflegung"
        @close="stelltEin = false"
      />
      <Kuechenplan
        v-if="druckt === 'kueche'"
        :verpflegung="verpflegung"
      />
      <Essensaushang
        v-if="druckt === 'aushang'"
        :verpflegung="verpflegung"
        :tag="gewaehlterTag"
      />
    </template>
  </div>
</template>
