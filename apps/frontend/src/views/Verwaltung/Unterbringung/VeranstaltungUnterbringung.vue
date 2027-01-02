<script setup lang="ts">
import {
  ArrowsRightLeftIcon,
  DocumentDuplicateIcon,
  HomeModernIcon,
  ListBulletIcon,
  PlusIcon,
  PrinterIcon,
  Squares2X2Icon,
} from '@heroicons/vue/24/outline'
import { useQuery } from '@tanstack/vue-query'
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'

import { apiClient } from '@/api'
import Button from '@/components/UIComponents/Button.vue'
import ConfirmDialog from '@/components/UIComponents/ConfirmDialog.vue'
import ExportKnopf from '@/components/UIComponents/ExportKnopf.vue'
import Kennzahlen from '@/components/UIComponents/Kennzahlen.vue'
import Loading from '@/components/UIComponents/Loading.vue'
import PageHeader from '@/components/UIComponents/PageHeader.vue'
import RouteTabs from '@/components/UIComponents/RouteTabs.vue'
import { useDrucken } from '@/composables/useDrucken'
import { useRouteTitle } from '@/composables/useRouteTitle'
import { useSpeichern } from '@/composables/useSpeichern'
import { exportLink } from '@/helpers/exportLink'
import { mehrzahl } from '@/helpers/mehrzahl'
import { dayjs } from '@codeanker/helpers'
import Belegungsplan from './Belegungsplan.vue'
import { kennzahlen } from './rechnen'
import UnterkunftDialog from './UnterkunftDialog.vue'
import { useUnterbringung } from './useUnterbringung'

const { setTitle } = useRouteTitle()
setTitle('Unterbringung')

const route = useRoute()
const { plan, veranstaltung, veranstaltungId, bearbeitbar } = useUnterbringung()

const tabs = [
  { name: 'Verteilen', icon: ArrowsRightLeftIcon, to: { name: 'Unterbringung Verteilen' } },
  { name: 'Plan', icon: Squares2X2Icon, to: { name: 'Unterbringung Plan' } },
  { name: 'Tabelle', icon: ListBulletIcon, to: { name: 'Unterbringung Tabelle' } },
  { name: 'Häuser und Zelte', icon: HomeModernIcon, to: { name: 'Unterbringung Unterkünfte' } },
]
const legtFest = computed(() => route.name === 'Unterbringung Unterkünfte')

const zahlen = computed(() => (plan.value ? kennzahlen(plan.value) : undefined))
const beschreibung = computed(() => {
  if (legtFest.value) return 'Hier legst du fest, welche Häuser, Zimmer und Zelte es bei dieser Veranstaltung gibt.'
  if (!zahlen.value) return undefined
  const { personen, gruppen } = zahlen.value
  return `${mehrzahl(personen, 'bestätigte Person', 'bestätigte Personen')} in ${mehrzahl(gruppen, 'Gruppe', 'Gruppen')} auf Häuser, Zimmer und Zelte verteilen`
})
const leiste = computed(() => {
  const { plaetze, belegt, offen, frei, reserviert, zuViel } = zahlen.value!
  return [
    { text: 'Schlafplätze', wert: plaetze },
    { text: 'verteilt', wert: belegt },
    { text: 'noch zu verteilen', wert: offen, farbe: offen > 0 ? ('schlecht' as const) : undefined },
    { text: 'frei', wert: frei, farbe: 'gut' as const },
    { text: 'reserviert', wert: reserviert },
    { text: 'zu viel', wert: zuViel, farbe: zuViel > 0 ? ('schlecht' as const) : undefined },
  ]
})

const { data: vorlage } = useQuery({
  queryKey: ['unterbringung', 'vorlage', veranstaltungId],
  queryFn: () => apiClient.unterbringung.vorlage.query({ veranstaltungId: veranstaltungId.value! }),
  enabled: computed(() => legtFest.value && bearbeitbar.value && !!veranstaltungId.value),
})
/** Zwei Veranstaltungen im selben Jahr unterscheidet nur der Name */
const vorlageText = computed(() => {
  if (!vorlage.value) return ''
  const jahr = dayjs(vorlage.value.beginn).year()
  return jahr === dayjs(veranstaltung.value?.beginn).year() ? vorlage.value.name : String(jahr)
})
const { mutate: uebernehmen, isPending: uebernimmt } = useSpeichern(
  () => apiClient.unterbringung.uebernehmen.mutate({ veranstaltungId: veranstaltungId.value! }),
  {
    laedt: [['unterbringung']],
    erfolg: ({ unterkuenfte, ohneZelt }) => {
      if (unterkuenfte === 0) return 'Alle Orte gab es hier schon'
      const zelte = ohneZelt > 0 ? `. ${mehrzahl(ohneZelt, 'Zelt ist', 'Zelte sind')} nicht mehr verfügbar` : ''
      return `${mehrzahl(unterkuenfte, 'Ort', 'Orte')} übernommen${zelte}`
    },
    fehler: 'Die Orte konnten nicht übernommen werden.',
  }
)

const neu = ref(false)
const { druckt, drucken } = useDrucken<'belegungsplan'>()
</script>

<template>
  <PageHeader
    title="Unterbringung"
    :description="beschreibung"
  >
    <template v-if="!legtFest">
      <Button
        color="secondary"
        class="flex items-center max-md:!hidden"
        :disabled="!plan"
        @click="drucken('belegungsplan')"
      >
        <PrinterIcon class="size-5" />
        <span>Drucken</span>
      </Button>
      <ExportKnopf :href="exportLink('sheet/belegungsplan', { veranstaltungId })" />
    </template>
    <template v-else-if="bearbeitbar">
      <ConfirmDialog
        v-if="vorlage"
        :title="`Orte aus ${vorlageText} übernehmen?`"
        :description="`Häuser, Zimmer und Zeltplätze kommen von ${vorlage.name}, die Belegung nicht. Orte mit gleichem Namen bleiben hier unverändert.`"
        action="Übernehmen"
        color="primary"
        @confirm="uebernehmen()"
      >
        <Button
          color="secondary"
          class="flex items-center"
          :disabled="uebernimmt"
        >
          <DocumentDuplicateIcon class="size-5" />
          <span>Aus {{ vorlageText }} übernehmen</span>
        </Button>
      </ConfirmDialog>
      <Button
        class="flex items-center"
        @click="neu = true"
      >
        <PlusIcon class="size-5" />
        <span>Ort anlegen</span>
      </Button>
    </template>
  </PageHeader>
  <RouteTabs :tabs="tabs" />

  <Loading v-if="!plan" />
  <template v-else>
    <Kennzahlen
      v-if="!legtFest"
      :zahlen="leiste"
    />
    <RouterView />
    <Belegungsplan
      v-if="druckt && veranstaltung"
      :plan="plan"
      :veranstaltung="veranstaltung"
    />
  </template>
  <UnterkunftDialog
    v-if="neu && veranstaltungId"
    :veranstaltung-id="veranstaltungId"
    @close="neu = false"
  />
</template>
