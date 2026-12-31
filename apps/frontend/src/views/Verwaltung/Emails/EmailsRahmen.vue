<script setup lang="ts">
import { BoltIcon, DocumentDuplicateIcon, PaperAirplaneIcon, SwatchIcon } from '@heroicons/vue/24/outline'

import PageHeader from '@/components/UIComponents/PageHeader.vue'
import RouteTabs from '@/components/UIComponents/RouteTabs.vue'
import { useRouteTitle } from '@/composables/useRouteTitle'

/** Kopf und Reiter der E-Mails einer Veranstaltung. Die Knöpfe rechts gehören zum geöffneten Reiter. */
defineProps<{ beschreibung: string }>()

const { setTitle } = useRouteTitle()
setTitle('E-Mails')

const reiter = [
  { name: 'Gesendet', icon: PaperAirplaneIcon, to: { name: 'E-Mails Gesendet' } },
  { name: 'Vorlagen', icon: DocumentDuplicateIcon, to: { name: 'E-Mails Vorlagen' } },
  { name: 'Automatische E-Mails', icon: BoltIcon, to: { name: 'E-Mails Automatisch' } },
  { name: 'Aussehen', icon: SwatchIcon, to: { name: 'E-Mails Aussehen' } },
]
</script>

<template>
  <div>
    <PageHeader
      title="E-Mails"
      :description="beschreibung"
    >
      <slot name="aktionen" />
    </PageHeader>
    <RouteTabs :tabs="reiter" />
    <slot />
  </div>
</template>
