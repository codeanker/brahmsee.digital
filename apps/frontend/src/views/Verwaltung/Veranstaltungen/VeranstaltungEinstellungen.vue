<script setup lang="ts">
import { ClipboardDocumentListIcon, Cog6ToothIcon, LinkIcon, ReceiptRefundIcon, SquaresPlusIcon } from '@heroicons/vue/24/outline'

import RouteTabs from '@/components/UIComponents/RouteTabs.vue'
import { useRouteTitle } from '@/composables/useRouteTitle'

const { setTitle } = useRouteTitle()
setTitle('Einstellungen')

const tabs = [
  { name: 'Allgemein', icon: Cog6ToothIcon, to: { name: 'VerwaltungVeranstaltungEdit' } },
  { name: 'Bedingungen', icon: ClipboardDocumentListIcon, to: { name: 'Verwaltung Veranstaltung Bedingungen' } },
  { name: 'Storno', icon: ReceiptRefundIcon, to: { name: 'Verwaltung Veranstaltung Storno' } },
  { name: 'Felder', icon: SquaresPlusIcon, to: { name: 'Verwaltung Veranstaltung Felder' } },
  { name: 'Anmeldelinks', icon: LinkIcon, to: { name: 'Verwaltung Veranstaltung Anmeldelinks' } },
]
</script>

<template>
  <RouteTabs :tabs="tabs" />
  <RouterView />
</template>
