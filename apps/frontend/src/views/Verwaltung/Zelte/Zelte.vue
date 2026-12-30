<script setup lang="ts">
import { ArchiveBoxIcon, CalendarDaysIcon, Cog6ToothIcon, PlusIcon } from '@heroicons/vue/24/outline'
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'

import Button from '@/components/UIComponents/Button.vue'
import ExportKnopf from '@/components/UIComponents/ExportKnopf.vue'
import PageHeader from '@/components/UIComponents/PageHeader.vue'
import RouteTabs from '@/components/UIComponents/RouteTabs.vue'
import { darfPlattform } from '@/composables/useRechte'
import { useRouteTitle } from '@/composables/useRouteTitle'
import { exportLink } from '@/helpers/exportLink'
import Zelttypen from './Zelttypen.vue'

const { setTitle } = useRouteTitle()
setTitle('Zelte')

const route = useRoute()
const einsaetze = computed(() => route.name === 'Zelte Einsätze')
const zeigtTypen = ref(false)

const tabs = [
  { name: 'Bestand', icon: ArchiveBoxIcon, to: { name: 'Zelte Bestand' } },
  { name: 'Einsätze', icon: CalendarDaysIcon, to: { name: 'Zelte Einsätze' } },
]
</script>

<template>
  <div>
    <PageHeader
      title="Zelte"
      :description="
        einsaetze
          ? 'Welche Veranstaltung braucht wann welche Zelte?'
          : 'Alle Zelte vom Landesverband und den Gliederungen. Der Bestand gilt für alle Veranstaltungen.'
      "
    >
      <ExportKnopf
        v-if="einsaetze"
        :href="exportLink('sheet/zelteinsaetze')"
      />
      <template v-else-if="darfPlattform('stammdaten.bearbeiten')">
        <Button
          color="secondary"
          class="flex items-center"
          @click="zeigtTypen = true"
        >
          <Cog6ToothIcon class="size-5" />
          <span>Zelttypen</span>
        </Button>
        <Button
          class="flex items-center"
          :to="{ name: 'Zelte Bestand', params: { zeltId: 'neu' } }"
        >
          <PlusIcon class="size-5" />
          <span>Zelt hinzufügen</span>
        </Button>
      </template>
    </PageHeader>
    <RouteTabs :tabs="tabs" />
    <RouterView />
    <Zelttypen
      v-if="zeigtTypen"
      @close="zeigtTypen = false"
    />
  </div>
</template>
