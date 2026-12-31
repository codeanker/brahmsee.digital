<script setup lang="ts">
import { BanknotesIcon, Cog6ToothIcon, PlusIcon } from '@heroicons/vue/24/outline'
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import Button from '@/components/UIComponents/Button.vue'
import Hinweis from '@/components/UIComponents/Hinweis.vue'
import Loading from '@/components/UIComponents/Loading.vue'
import Umschalter from '@/components/UIComponents/Umschalter.vue'
import AuszahlenDialog from './AuszahlenDialog.vue'
import FinanzenRahmen from './FinanzenRahmen.vue'
import PersonenFreigebenDialog from './PersonenFreigebenDialog.vue'
import ReisekostenAbrechnungen from './ReisekostenAbrechnungen.vue'
import ReisekostenFormularSheet from './ReisekostenFormularSheet.vue'
import ReisekostenFreigaben from './ReisekostenFreigaben.vue'
import { useFinanzrechte, useReisekosten } from './useFinanzen'

const route = useRoute()
const router = useRouter()
const { veranstaltungId, freigebbar } = useFinanzrechte()
const { abrechnungen, freigaben } = useReisekosten()
const { data: liste } = abrechnungen
const { data: crew } = freigaben

const ansicht = computed({
  get: () => (route.query.ansicht === 'freigaben' ? 'freigaben' : 'abrechnungen'),
  set: (neu) => router.replace({ query: neu === 'freigaben' ? { ansicht: neu } : {} }),
})
const freigegeben = computed(() => crew.value?.crew.filter(({ freigabe }) => freigabe?.erlaubt).length ?? 0)

const blende = ref<'freigeben' | 'auszahlen'>()
const formularFuer = ref<string>()
const person = computed(() => crew.value?.crew.find(({ anmeldungId }) => anmeldungId === formularFuer.value))
function oeffneFormular(anmeldungId: string) {
  blende.value = undefined
  formularFuer.value = anmeldungId
}
function oeffne(neu: 'freigeben' | 'auszahlen') {
  formularFuer.value = undefined
  blende.value = neu
}
</script>

<template>
  <FinanzenRahmen beschreibung="Nur für die Crew. Du gibst Personen frei, sie bekommen dann ein eigenes Formular.">
    <template #aktionen>
      <Button
        color="secondary"
        class="flex items-center"
        :to="{ name: 'Reisekosten Sätze', params: { veranstaltungId } }"
      >
        <Cog6ToothIcon class="size-5" />
        <span>Sätze</span>
      </Button>
      <template v-if="freigebbar">
        <Button
          color="secondary"
          class="flex items-center"
          @click="oeffne('auszahlen')"
        >
          <BanknotesIcon class="size-5" />
          <span>Auszahlen</span>
        </Button>
        <Button
          class="flex items-center"
          @click="oeffne('freigeben')"
        >
          <PlusIcon class="size-5" />
          <span>Personen freigeben</span>
        </Button>
      </template>
    </template>

    <Loading v-if="!liste || !crew" />
    <template v-else>
      <Hinweis
        v-if="crew.beispiel"
        art="warnung"
        class="mb-5"
      >
        Die Kilometersätze sind noch Beispielwerte.
        <RouterLink
          :to="{ name: 'Reisekosten Sätze', params: { veranstaltungId } }"
          class="font-medium underline"
          >Sätze prüfen und speichern</RouterLink
        >
      </Hinweis>
      <Umschalter
        v-model="ansicht"
        class="mb-5"
        label="Ansicht"
        :optionen="[
          { wert: 'abrechnungen', text: 'Abrechnungen' },
          { wert: 'freigaben', text: `Freigaben (${freigegeben})` },
        ]"
      />
      <ReisekostenAbrechnungen
        v-if="ansicht === 'abrechnungen'"
        :reisekosten="liste"
        :laedt="abrechnungen.isFetching"
        :refetch="abrechnungen.refetch"
      />
      <ReisekostenFreigaben
        v-else
        :freigaben="crew"
        :laedt="freigaben.isFetching"
        :refetch="freigaben.refetch"
        :geoeffnet="formularFuer"
        @formular="oeffneFormular"
      />
    </template>

    <PersonenFreigebenDialog
      v-if="blende === 'freigeben' && crew"
      :freigaben="crew"
      @close="blende = undefined"
    />
    <AuszahlenDialog
      v-if="blende === 'auszahlen'"
      @close="blende = undefined"
    />
    <ReisekostenFormularSheet
      v-if="person && crew"
      :key="person.anmeldungId"
      :person="person"
      :freigaben="crew"
      @close="formularFuer = undefined"
    />
  </FinanzenRahmen>
</template>
