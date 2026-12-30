<script setup lang="ts">
import { ExclamationTriangleIcon, PrinterIcon } from '@heroicons/vue/24/outline'
import { computed, watchEffect } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import Button from '@/components/UIComponents/Button.vue'
import ExportKnopf from '@/components/UIComponents/ExportKnopf.vue'
import Loading from '@/components/UIComponents/Loading.vue'
import NichtGefunden from '@/components/UIComponents/NichtGefunden.vue'
import PageHeader from '@/components/UIComponents/PageHeader.vue'
import Umschalter from '@/components/UIComponents/Umschalter.vue'
import { useDrucken } from '@/composables/useDrucken'
import { useRouteTitle } from '@/composables/useRouteTitle'
import { exportLink } from '@/helpers/exportLink'
import { mehrzahl } from '@/helpers/mehrzahl'
import Kuechenplan from './Kuechenplan.vue'
import MengenKarten from './MengenKarten.vue'
import MengenKopf from './MengenKopf.vue'
import MengenTabelle from '@/components/UIComponents/MengenTabelle.vue'
import MengenZellen from './MengenZellen.vue'
import { artNamen, beiMahlzeit, jeOrtUndSchicht, schichtText, tage } from './rechnen'
import { useVerpflegung } from './useVerpflegung'

const route = useRoute()
const router = useRouter()
const { verpflegung, veranstaltungId, unvertraeglich } = useVerpflegung()
const { druckt, drucken } = useDrucken()

const alleTage = computed(() => tage(verpflegung.value?.mahlzeiten ?? []))
const mahlzeit = computed(() => verpflegung.value?.mahlzeiten.find(({ id }) => id === route.params.mahlzeitId))
const tag = computed(() => alleTage.value.find(({ mahlzeiten }) => mahlzeiten.some(({ id }) => id === mahlzeit.value?.id)))
const titel = computed(() => (mahlzeit.value ? `${tag.value!.kurz}, ${artNamen[mahlzeit.value.type]}` : 'Mahlzeit'))

const { setTitle } = useRouteTitle()
watchEffect(() => setTitle(titel.value))

const oeffnen = (mahlzeitId: string) => router.replace({ name: 'Verpflegung Mahlzeit', params: { mahlzeitId } })
const gewaehlterTag = computed({
  get: () => tag.value?.wert ?? '',
  set(wert) {
    // Dieselbe Mahlzeit am anderen Tag, am An- und Abreisetag gibt es vielleicht nur eine andere
    const { mahlzeiten } = alleTage.value.find((t) => t.wert === wert)!
    oeffnen((mahlzeiten.find(({ type }) => type === mahlzeit.value?.type) ?? mahlzeiten[0]!).id)
  },
})
const gewaehlteMahlzeit = computed({ get: () => mahlzeit.value?.id ?? '', set: oeffnen })

const bloecke = computed(() => (mahlzeit.value ? jeOrtUndSchicht(verpflegung.value!, mahlzeit.value) : []))
const mengen = computed(() => beiMahlzeit(verpflegung.value!, mahlzeit.value!.id))
const beschreibung = computed(() => {
  if (!mahlzeit.value) return undefined
  const orte = bloecke.value.filter(({ ort }) => ort).length
  const personen = mehrzahl(mengen.value.personen, 'Person', 'Personen')
  return orte > 0 ? `${personen} in ${mehrzahl(orte, 'Essensort', 'Essensorten')}` : personen
})
</script>

<template>
  <Loading v-if="!verpflegung" />
  <NichtGefunden v-else-if="!mahlzeit" />
  <div v-else>
    <PageHeader
      :title="titel"
      :description="beschreibung"
    >
      <Button
        v-if="unvertraeglich()"
        color="outline"
        class="flex items-center"
        :to="unvertraeglich({ mahlzeit: mahlzeit.id })"
      >
        <ExclamationTriangleIcon class="size-5" />
        <span>Unverträglichkeiten</span>
      </Button>
      <ExportKnopf :href="exportLink('sheet/kuechenliste', { veranstaltungId })" />
      <Button
        class="flex items-center max-md:!hidden"
        @click="drucken('seite')"
      >
        <PrinterIcon class="size-5" />
        <span>Küchenplan drucken</span>
      </Button>
    </PageHeader>
    <div class="mb-5 flex flex-wrap gap-3">
      <Umschalter
        v-model="gewaehlterTag"
        :optionen="alleTage.map(({ wert, kurz }) => ({ wert, text: kurz }))"
        label="Tag"
      />
      <Umschalter
        v-model="gewaehlteMahlzeit"
        :optionen="tag!.mahlzeiten.map(({ id, type }) => ({ wert: id, text: artNamen[type] }))"
        label="Mahlzeit"
      />
    </div>
    <MengenKarten
      :mengen="mengen"
      :ziel="(art) => unvertraeglich({ art, mahlzeit: mahlzeit!.id })"
    />
    <MengenTabelle label="Mengen je Schicht">
      <thead>
        <tr>
          <th scope="col">Schicht</th>
          <MengenKopf />
        </tr>
      </thead>
      <tbody
        v-for="{ ort, zeilen } in bloecke"
        :key="ort?.id ?? ''"
      >
        <tr class="gruppe">
          <th
            scope="rowgroup"
            colspan="11"
          >
            {{ ort?.name ?? 'Ohne Essensort' }}
          </th>
        </tr>
        <tr
          v-for="({ schicht, gruppen, mengen: zahlen }, i) in zeilen"
          :key="schicht?.id ?? ''"
          :class="{ hinterlegt: i % 2 === 1 }"
        >
          <th
            scope="row"
            class="min-w-44 max-w-72"
          >
            <b
              class="block font-semibold"
              :class="{ 'text-red-800 dark:text-red-400': !schicht }"
              >{{ schicht ? schichtText(schicht) : 'Ohne Schicht' }}</b
            >
            <span class="text-sm text-slate-600 dark:text-gray-400">{{ gruppen.map(({ name }) => name).join(', ') }}</span>
          </th>
          <MengenZellen :mengen="zahlen" />
        </tr>
      </tbody>
    </MengenTabelle>
    <Kuechenplan
      v-if="druckt"
      :verpflegung="verpflegung"
      :tag="tag"
    />
  </div>
</template>
