<script setup lang="ts">
import {
  BanknotesIcon,
  BuildingStorefrontIcon,
  CalculatorIcon,
  DocumentCurrencyEuroIcon,
  ReceiptPercentIcon,
  ScaleIcon,
  TruckIcon,
} from '@heroicons/vue/24/outline'
import { computed } from 'vue'

import PageHeader from '@/components/UIComponents/PageHeader.vue'
import RouteTabs from '@/components/UIComponents/RouteTabs.vue'
import { useAktiveVeranstaltung } from '@/composables/useAktiveVeranstaltung'
import { useRouteTitle } from '@/composables/useRouteTitle'

/** Kopf und Reiter jeder Finanzseite. Die Knöpfe rechts gehören zum geöffneten Reiter. */
defineProps<{ beschreibung: string }>()

const { setTitle } = useRouteTitle()
setTitle('Finanzen')

const { darfHier } = useAktiveVeranstaltung()

const alle = [
  { name: 'Plan und Ist', icon: ScaleIcon, to: { name: 'Finanzen Plan' } },
  { name: 'Kalkulation', icon: CalculatorIcon, to: { name: 'Finanzen Kalkulation' } },
  { name: 'Belege', icon: DocumentCurrencyEuroIcon, to: { name: 'Finanzen Belege' } },
  { name: 'Reisekosten', icon: TruckIcon, to: { name: 'Finanzen Reisekosten' } },
  { name: 'Kasse', icon: BanknotesIcon, to: { name: 'Finanzen Kasse' } },
  { name: 'Kiosk', icon: BuildingStorefrontIcon, to: { name: 'Finanzen Kiosk' } },
  { name: 'Abrechnung', icon: ReceiptPercentIcon, to: { name: 'Finanzen Abrechnung' } },
]
/** Wer nur den Kiosk führt, sieht auch nur ihn */
const reiter = computed(() =>
  alle.filter(({ name }) => darfHier(name === 'Kiosk' ? 'kiosk.ansehen' : 'finanzen.ansehen'))
)
</script>

<template>
  <div>
    <PageHeader
      title="Finanzen"
      :description="beschreibung"
    >
      <slot name="aktionen" />
    </PageHeader>
    <RouteTabs :tabs="reiter" />
    <slot />
  </div>
</template>
