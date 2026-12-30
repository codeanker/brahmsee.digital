<script setup lang="ts">
import {
  ClipboardDocumentListIcon,
  Cog6ToothIcon,
  LinkIcon,
  ReceiptRefundIcon,
  ShoppingBagIcon,
  SquaresPlusIcon,
  UserGroupIcon,
} from '@heroicons/vue/24/outline'
import { computed } from 'vue'
import { useRoute } from 'vue-router'

import NurAnsehen from '@/components/UIComponents/NurAnsehen.vue'
import RouteTabs from '@/components/UIComponents/RouteTabs.vue'
import { useAktiveVeranstaltung } from '@/composables/useAktiveVeranstaltung'
import { useRouteTitle } from '@/composables/useRouteTitle'

const { setTitle } = useRouteTitle()
setTitle('Einstellungen')

const tabs = [
  { name: 'Allgemein', icon: Cog6ToothIcon, to: { name: 'VerwaltungVeranstaltungEdit' } },
  { name: 'Bedingungen', icon: ClipboardDocumentListIcon, to: { name: 'Verwaltung Veranstaltung Bedingungen' } },
  { name: 'Storno', icon: ReceiptRefundIcon, to: { name: 'Verwaltung Veranstaltung Storno' } },
  { name: 'Felder', icon: SquaresPlusIcon, to: { name: 'Verwaltung Veranstaltung Felder' } },
  { name: 'Anmeldelinks', icon: LinkIcon, to: { name: 'Verwaltung Veranstaltung Anmeldelinks' } },
  { name: 'T-Shirts', icon: ShoppingBagIcon, to: { name: 'Verwaltung Veranstaltung T-Shirts Einstellungen' } },
  { name: 'Team', icon: UserGroupIcon, to: { name: 'Verwaltung Veranstaltung Team' } },
]

// Diese Reiter zeigen Tabellen. Filtern und Blättern bleibt dort möglich, sie blenden ihre Knöpfe selbst aus.
const mitTabelle = ['Verwaltung Veranstaltung Anmeldelinks', 'Verwaltung Veranstaltung Team']
const route = useRoute()
const { darfHier } = useAktiveVeranstaltung()
const gesperrt = computed(() => !darfHier('einstellungen.bearbeiten') && !mitTabelle.includes(String(route.name)))
</script>

<template>
  <RouteTabs :tabs="tabs" />
  <NurAnsehen :gesperrt="gesperrt">
    <RouterView />
  </NurAnsehen>
</template>
