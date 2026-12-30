<script setup lang="ts">
import { CalendarDaysIcon, ChartBarIcon, Cog6ToothIcon, ExclamationTriangleIcon, PrinterIcon } from '@heroicons/vue/24/outline'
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
import { leseUnvertraeglichFilter } from '@codeanker/api'
import Essensaushang from './Essensaushang.vue'
import Kuechenplan from './Kuechenplan.vue'
import OrteUndSchichten from './OrteUndSchichten.vue'
import { gesamt, tage } from './rechnen'
import UnvertraeglichkeitenDruck from './UnvertraeglichkeitenDruck.vue'
import { useVerpflegung } from './useVerpflegung'

const { setTitle } = useRouteTitle()
setTitle('Verpflegung')

const route = useRoute()
const { verpflegung, veranstaltungId, bearbeitbar } = useVerpflegung()
const { druckt, drucken } = useDrucken<'kueche' | 'aushang' | 'liste'>()
const stelltEin = ref(false)

const tabs = computed(() => [
  { name: 'Auswertung für die Küche', icon: ChartBarIcon, to: { name: 'Verpflegung Auswertung' } },
  ...(verpflegung.value?.namenSichtbar === false
    ? []
    : [{ name: 'Unverträglichkeiten', icon: ExclamationTriangleIcon, to: { name: 'Verpflegung Unverträglichkeiten' } }]),
  { name: 'Essensplanung', icon: CalendarDaysIcon, to: { name: 'Verpflegung Essensplanung' } },
])
const zeigtNamen = computed(() => route.name === 'Verpflegung Unverträglichkeiten')
const plant = computed(() => route.name === 'Verpflegung Essensplanung')
const beschreibung = computed(() => {
  if (!verpflegung.value) return undefined
  if (plant.value) {
    return bearbeitbar.value
      ? 'Wer isst wo und wann? Ein Klick auf ein Feld ordnet die Gliederung der Schicht zu.'
      : 'Wer isst wo und wann?'
  }
  if (zeigtNamen.value) return verpflegung.value.namenSichtbar ? 'Wer bei den bestätigten Personen etwas nicht verträgt.' : undefined
  const { personen } = gesamt(verpflegung.value)
  return `Gezählt ${personen === 1 ? 'wird die' : 'werden die'} ${mehrzahl(personen, 'bestätigte Person', 'bestätigten Personen')}.`
})
/** Filter der Liste, wie er in der Adresse steht */
const gewaehlt = computed(() =>
  Object.fromEntries(
    Object.entries(leseUnvertraeglichFilter(route.query)).flatMap(([name, wert]) => (wert?.length ? [[name, String(wert)]] : []))
  )
)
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
      <template v-else-if="zeigtNamen">
        <template v-if="verpflegung?.namenSichtbar">
          <ExportKnopf :href="exportLink('sheet/unvertraeglichkeiten', { ...gewaehlt, veranstaltungId })" />
          <Button
            class="flex items-center max-md:!hidden"
            @click="drucken('liste')"
          >
            <PrinterIcon class="size-5" />
            <span>Liste drucken</span>
          </Button>
        </template>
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
      v-slot="{ Component }"
    >
      <component
        :is="Component"
        v-bind="plant ? { stelltEin, onEinstellen: () => (stelltEin = true) } : {}"
      />
    </RouterView>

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
      <UnvertraeglichkeitenDruck
        v-if="druckt === 'liste'"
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
