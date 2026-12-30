<script setup lang="ts">
import { dayjs } from '@codeanker/helpers'
import { ArchiveBoxIcon, ClipboardDocumentCheckIcon, Cog6ToothIcon, PlusIcon, PrinterIcon, ShoppingBagIcon } from '@heroicons/vue/24/outline'
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'

import Button from '@/components/UIComponents/Button.vue'
import Loading from '@/components/UIComponents/Loading.vue'
import PageHeader from '@/components/UIComponents/PageHeader.vue'
import RouteTabs from '@/components/UIComponents/RouteTabs.vue'
import { useDrucken } from '@/composables/useDrucken'
import { useRouteTitle } from '@/composables/useRouteTitle'
import BestellungSheet from './BestellungSheet.vue'
import BuchungenSheet from './BuchungenSheet.vue'
import DruckereiSheet from './DruckereiSheet.vue'
import Packzettel from './Packzettel.vue'
import { useTshirts, type Blende } from './useTshirts'
import VerkaufSheet from './VerkaufSheet.vue'
import ZaehlungSheet from './ZaehlungSheet.vue'

const { setTitle } = useRouteTitle()
setTitle('T-Shirts')

const route = useRoute()
const { veranstaltungId, tshirts, stand, darfHier, bearbeitbar } = useTshirts()
const { druckt, drucken } = useDrucken()
const blende = ref<Blende>()

const reiter = [
  { name: 'Bestellung', icon: ShoppingBagIcon, to: { name: 'T-Shirts Bestellung' } },
  { name: 'Ausgabe', icon: ClipboardDocumentCheckIcon, to: { name: 'T-Shirts Ausgabe' } },
  { name: 'Bestand', icon: ArchiveBoxIcon, to: { name: 'T-Shirts Bestand' } },
]
const beschreibung = computed(() => {
  switch (route.name) {
    case 'T-Shirts Ausgabe':
      return 'Vor Ort packst du je Gliederung einen Stapel und hakst ihn bei der Ausgabe ab.'
    case 'T-Shirts Bestand':
      return `Stand: ${dayjs(stand.value).format('dddd, D. MMMM, HH:mm')} Uhr. Ausgabe und Verkauf ziehen den Bestand automatisch ab.`
    default:
      return 'Die Größen kommen aus den Anmeldungen. Du ergänzt die Reserve für den freien Verkauf.'
  }
})
const einstellungen = computed(() => ({
  name: 'Verwaltung Veranstaltung T-Shirts Einstellungen',
  params: { veranstaltungId: veranstaltungId.value },
}))
</script>

<template>
  <PageHeader
    title="T-Shirts"
    :description="beschreibung"
  >
    <template v-if="tshirts">
      <Button
        v-if="route.name === 'T-Shirts Bestellung' && darfHier('einstellungen.ansehen')"
        color="secondary"
        class="flex items-center"
        :to="einstellungen"
      >
        <Cog6ToothIcon class="size-5" />
        <span>Einstellungen</span>
      </Button>
      <Button
        v-if="route.name === 'T-Shirts Ausgabe'"
        class="flex items-center max-md:!hidden"
        :disabled="tshirts.gruppen.length === 0"
        @click="drucken('seite')"
      >
        <PrinterIcon class="size-5" />
        <span>Packzettel drucken</span>
      </Button>
      <template v-if="route.name === 'T-Shirts Bestand' && bearbeitbar">
        <Button
          color="secondary"
          class="flex items-center"
          @click="blende = { art: 'zaehlung' }"
        >
          <ClipboardDocumentCheckIcon class="size-5" />
          <span>Bestand zählen</span>
        </Button>
        <Button
          class="flex items-center"
          @click="blende = { art: 'verkauf' }"
        >
          <PlusIcon class="size-5" />
          <span>Verkauf eintragen</span>
        </Button>
      </template>
    </template>
  </PageHeader>
  <RouteTabs :tabs="reiter" />

  <Loading v-if="tshirts === undefined" />
  <p v-else-if="tshirts === null">
    Bei dieser Veranstaltung gibt es keine T-Shirts.
    <template v-if="darfHier('einstellungen.bearbeiten')">
      Du kannst sie in den
      <RouterLink
        :to="einstellungen"
        class="font-medium text-primary-700 underline dark:text-primary-400"
        >Einstellungen</RouterLink
      >
      anbieten.
    </template>
  </p>
  <template v-else>
    <RouterView
      :tshirts="tshirts"
      :bearbeitbar="bearbeitbar"
      @blende="(neu: Blende) => (blende = neu)"
    />
    <BestellungSheet
      v-if="blende?.art === 'bestellung'"
      :tshirts="tshirts"
      :buchung="blende.buchung"
      @close="blende = undefined"
    />
    <DruckereiSheet
      v-if="blende?.art === 'druckerei'"
      :tshirts="tshirts"
      @close="blende = undefined"
    />
    <VerkaufSheet
      v-if="blende?.art === 'verkauf'"
      :tshirts="tshirts"
      @close="blende = undefined"
    />
    <ZaehlungSheet
      v-if="blende?.art === 'zaehlung'"
      :tshirts="tshirts"
      @close="blende = undefined"
    />
    <BuchungenSheet
      v-if="blende?.art === 'buchungen'"
      :tshirts="tshirts"
      :bearbeitbar="bearbeitbar"
      @close="blende = undefined"
    />
    <Packzettel
      v-if="druckt"
      :tshirts="tshirts"
    />
  </template>
</template>
