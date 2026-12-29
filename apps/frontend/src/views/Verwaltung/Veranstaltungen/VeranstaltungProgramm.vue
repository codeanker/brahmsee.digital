<script setup lang="ts">
import { DocumentDuplicateIcon, PlusIcon, RocketLaunchIcon } from '@heroicons/vue/24/outline'
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { toast } from 'vue-sonner'

import Button from '@/components/UIComponents/Button.vue'
import PageHeader from '@/components/UIComponents/PageHeader.vue'
import { useAktiveVeranstaltung } from '@/composables/useAktiveVeranstaltung'
import { useRouteTitle } from '@/composables/useRouteTitle'
import ProgramList from '../Program/ProgramList.vue'

const { setTitle } = useRouteTitle()
setTitle('Programm')

const route = useRoute()
const { veranstaltung } = useAktiveVeranstaltung()

const publicProgramLink = computed(() => {
  if (!veranstaltung.value || !veranstaltung.value.publicReadToken) {
    return null
  }
  return `https://${veranstaltung.value.hostname?.hostname}/veranstaltung/${veranstaltung.value.publicReadToken}`
})

function copyProgramLink() {
  if (publicProgramLink.value) {
    navigator.clipboard.writeText(publicProgramLink.value)
    toast.success('Link in Zwischenablage kopiert')
  }
}
</script>

<template>
  <PageHeader
    title="Programm"
    description="Die Programmpunkte dieser Veranstaltung."
  >
    <Button
      class="flex items-center"
      :to="{ name: 'Verwaltung Programmpunkt erstellen', params: { veranstaltungId: route.params.veranstaltungId } }"
    >
      <PlusIcon class="size-5" />
      <span>Programmpunkt anlegen</span>
    </Button>
  </PageHeader>

  <div
    v-if="publicProgramLink"
    class="p-6 bg-primary-100 dark:bg-primary-900 rounded-md my-8 flex items-top space-x-4"
  >
    <div><RocketLaunchIcon class="h-10 w-10 text-primary-600" /></div>
    <div class="w-full">
      <div class="font-bold text-lg text-primary-600">Die Programmpunkte sind öffentlich verfügbar</div>
      <div>Verteile den folgenden Link an die Teilnehmenden</div>
      <div class="flex mt-4">
        <input
          id="linkInput"
          v-model="publicProgramLink"
          type="text"
          class="form-control rounded-r-none bg-white dark:bg-primary-950"
          placeholder="Link"
          readonly
        />
        <button
          class="p-2 btn-primary rounded-l-none"
          type="button"
          @click="copyProgramLink"
        >
          <DocumentDuplicateIcon class="h-5 w-5" />
        </button>
      </div>
    </div>
  </div>

  <ProgramList :veranstaltung-id="route.params.veranstaltungId as string" />
</template>
