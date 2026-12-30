<script setup lang="ts">
import { PlusIcon } from '@heroicons/vue/24/outline'
import { computed } from 'vue'
import { useRoute } from 'vue-router'

import UnterveranstaltungenTable from '@/components/data/UnterveranstaltungenTable.vue'
import Button from '@/components/UIComponents/Button.vue'
import PageHeader from '@/components/UIComponents/PageHeader.vue'
import { useAktiveVeranstaltung } from '@/composables/useAktiveVeranstaltung'
import { useAnmeldungenCount } from '@/composables/useAnmeldungenCount'
import { useRouteTitle } from '@/composables/useRouteTitle'

const { setTitle } = useRouteTitle()
setTitle('Ausschreibungen')

const route = useRoute()
const { veranstaltung, darfHier } = useAktiveVeranstaltung()
const { data: counts } = useAnmeldungenCount(() => ({
  type: 'veranstaltung',
  veranstaltungId: route.params.veranstaltungId as string,
}))

const beschreibung = computed(() => {
  const text = 'Jede Gliederung meldet über ihre eigene Ausschreibung an.'
  if (!veranstaltung.value || !counts.value) return text
  return `${text} ${counts.value.BESTAETIGT} von ${veranstaltung.value.maxTeilnehmende} Plätzen sind bestätigt.`
})
</script>

<template>
  <PageHeader
    title="Ausschreibungen"
    :description="beschreibung"
  >
    <Button
      v-if="darfHier('ausschreibungen.bearbeiten')"
      class="flex items-center"
      :to="{ name: 'UnterveranstaltungCreate', params: { veranstaltungId: route.params.veranstaltungId } }"
    >
      <PlusIcon class="size-5" />
      <span>Ausschreibung anlegen</span>
    </Button>
  </PageHeader>
  <UnterveranstaltungenTable
    :mode="{ entity: 'veranstaltung', veranstaltungId: route.params.veranstaltungId as string }"
  />
</template>
