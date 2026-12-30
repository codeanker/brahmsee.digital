<script setup lang="ts">
import { Bars2Icon } from '@heroicons/vue/24/outline'
import { computed, ref } from 'vue'

import BasicSelect from '@/components/BasicInputs/BasicSelect.vue'
import Badge from '@/components/UIComponents/Badge.vue'
import { mehrzahl } from '@/helpers/mehrzahl'
import { istIn, nachtName, tagMonat, zeitraumName } from '@/helpers/naechte'
import { verteileBetten } from '@codeanker/api'
import { dayjs } from '@codeanker/helpers'
import Balken from './Balken.vue'
import PersonSheet from './PersonSheet.vue'
import { abschnitte, freieBetten, inNacht, name, type Crew, type Person, type Raum } from './rechnen'
import { useCrew, useCrewPlanung } from './useCrew'

const { plan } = defineProps<{ plan: Crew }>()
const { bearbeitbar, darfHier, veranstaltungId } = useCrew()
const { naechte } = plan
const { mitVorschau, greifen, patch } = useCrewPlanung(naechte)

const imAufbau = (nacht: Date) => nacht < plan.beginn
const aufbau = naechte.filter(imAufbau).length
const linie = (i: number) => (i === 0 || i === aufbau ? 'border-l-slate-300 dark:border-l-gray-600' : 'border-l-slate-200 dark:border-l-gray-700')

const gewaehlt = ref<string | number>(plan.haeuser[0]?.id ?? '')
const haus = computed(() => plan.haeuser.find(({ id }) => id === gewaehlt.value) ?? plan.haeuser[0])
const imRaum = (raum: Raum, personen: Person[]) => personen.filter(({ raumId }) => raumId === raum.id)

type Zelle = { start: number; laenge: number; person?: Person }
/** Eine Tabellenzeile: Balken der Personen, dazwischen freie Nächte */
function zellen(personen: Person[]): Zelle[] {
  const balken = personen.flatMap((person) => abschnitte(naechte, person.naechte).map((a) => ({ ...a, person })))
  return naechte.flatMap((nacht, i): Zelle[] => {
    const beginnt = balken.find(({ start }) => start === i)
    if (beginnt) return [beginnt]
    return personen.some((person) => istIn(person.naechte, nacht)) ? [] : [{ start: i, laenge: 1 }]
  })
}

const raeume = computed(() =>
  (haus.value?.raeume ?? []).map((raum) => {
    const gespeichert = imRaum(raum, plan.personen)
    const gezeigt = mitVorschau(plan.personen)
    let personen = imRaum(raum, gezeigt)
    if (gezeigt !== plan.personen) {
      // Beim Ziehen bleibt jede Person in ihrem Bett, sonst springen die Balken unter dem Zeiger weg
      const { betten } = verteileBetten(raum.betten, gespeichert)
      const bettVon = (id: string) => betten.findIndex((bett) => bett.some((p) => p.id === id)) + 1 || null
      personen = personen.map((person) => ({ ...person, bett: bettVon(person.id) }))
    }
    const { betten, ohneBett } = verteileBetten(raum.betten, personen)
    return {
      raum,
      text: `${mehrzahl(raum.betten, 'Bett', 'Betten')}, ${mehrzahl(personen.length, 'Person', 'Personen')}`,
      zuWenig: naechte
        .map((nacht) => ({ nacht, fehlen: -freieBetten(raum, personen, nacht) }))
        .filter(({ fehlen }) => fehlen > 0)
        .map(({ nacht, fehlen }) => `${nachtName(nacht)} ${mehrzahl(fehlen, 'Bett', 'Betten')} zu wenig`),
      zeilen: [
        ...betten.map((bett, i) => ({ bett: i + 1, zellen: zellen(bett) })),
        ...ohneBett.map((person) => ({ bett: undefined, zellen: zellen([person]) })),
      ],
    }
  })
)
const belegt = computed(() => {
  const ids = new Set(haus.value?.raeume.map(({ id }) => id))
  const personen = mitVorschau(plan.personen).filter(({ raumId }) => raumId !== null && ids.has(raumId))
  const betten = (haus.value?.raeume ?? []).reduce((n, raum) => n + raum.betten, 0)
  return naechte.map((nacht) => ({ personen: inNacht(personen, nacht), betten }))
})

const ohneZimmer = computed(() => plan.personen.filter((p) => p.raumId === null && p.naechte.length > 0))
const zeitText = (person: Person) => {
  const text = abschnitte(naechte, person.naechte).map(({ start, laenge }) =>
    zeitraumName(naechte[start]!, dayjs(naechte[start]).add(laenge, 'day').toDate())
  )
  return `${text.join(' und ')}, ${mehrzahl(person.naechte.length, 'Nacht', 'Nächte')}`
}

// Auf ein Bett ziehen
const gezogen = ref<Person>()
const ueber = ref<string>()
/** Betten belegt nur, wer sich über deren Ausschreibung angemeldet hat */
const passt = (raum: Raum) => !!gezogen.value && raum.ausschreibungIds.includes(gezogen.value.ausschreibungId)
function nimm(person: Person, event: DragEvent) {
  gezogen.value = person
  event.dataTransfer?.setData('text/plain', name(person))
}
function leg(raum: Raum, bett: number) {
  const person = gezogen.value
  gezogen.value = ueber.value = undefined
  if (person && (person.raumId !== raum.id || person.bett !== bett)) patch(person.id, { raumId: raum.id, bett })
}

const geoeffnet = ref<string>()
const person = computed(() => plan.personen.find(({ id }) => id === geoeffnet.value))
</script>

<template>
  <p v-if="!haus">
    Für die Crew ist noch kein Zimmer vorgesehen. Teile ihr unter
    <RouterLink
      :to="{ name: 'Unterbringung Verteilen', params: { veranstaltungId } }"
      class="font-medium text-primary-700 underline dark:text-primary-400"
      >Unterbringung</RouterLink
    >
    Häuser oder Zimmer zu.
  </p>
  <template v-else>
    <div class="mb-5 flex flex-wrap items-end gap-x-3.5 gap-y-2">
      <BasicSelect
        v-model="gewaehlt"
        class="min-w-0 grow max-md:w-full"
        label="Haus"
        :options="plan.haeuser.map(({ id, name: text, zusatz }) => ({ value: id, label: zusatz ? `${text} (${zusatz})` : text }))"
      />
      <p class="mb-2.5 text-slate-600 dark:text-gray-400">
        Weitere Häuser für die Crew legst du unter
        <RouterLink
          v-if="darfHier('unterbringung.ansehen')"
          :to="{ name: 'Unterbringung Verteilen', params: { veranstaltungId } }"
          class="underline"
          >Unterbringung</RouterLink
        ><template v-else>Unterbringung</template>
        fest.
      </p>
    </div>

    <section
      v-if="ohneZimmer.length > 0"
      class="mb-5 flex flex-wrap items-center gap-x-[18px] gap-y-2.5 rounded-xl border border-gray-200 bg-slate-50 px-[18px] py-3.5 dark:border-gray-700 dark:bg-slate-800"
      aria-labelledby="ohne-bett"
    >
      <h3
        id="ohne-bett"
        class="mb-0 text-[15px] font-semibold"
      >
        Noch ohne Bett: {{ mehrzahl(ohneZimmer.length, 'Person', 'Personen') }}
      </h3>
      <component
        :is="bearbeitbar ? 'button' : 'span'"
        v-for="offen in ohneZimmer"
        :key="offen.id"
        :type="bearbeitbar ? 'button' : undefined"
        :draggable="bearbeitbar"
        class="inline-flex min-h-10 items-center gap-2.5 rounded-lg border border-slate-300 bg-white px-3.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-700 dark:border-gray-600 dark:bg-gray-950"
        :class="bearbeitbar && 'cursor-grab'"
        :aria-label="bearbeitbar ? `${name(offen)}, ${zeitText(offen)}, Bett auswählen` : undefined"
        @click="bearbeitbar && (geoeffnet = offen.id)"
        @dragstart="nimm(offen, $event)"
        @dragend="gezogen = undefined"
      >
        <Bars2Icon
          v-if="bearbeitbar"
          class="size-[17px] text-slate-600 max-md:hidden dark:text-gray-400"
          aria-hidden="true"
        />
        <b class="font-semibold">{{ name(offen) }}</b>
        <span class="text-slate-600 dark:text-gray-400">{{ zeitText(offen) }}</span>
      </component>
      <span
        v-if="bearbeitbar"
        class="text-slate-600 dark:text-gray-400"
        ><span class="max-md:hidden">Auf ein freies Bett ziehen.</span
        ><span class="md:hidden">Zum Einteilen antippen.</span></span
      >
    </section>

    <div
      class="betten overflow-x-auto"
      tabindex="0"
      role="region"
      :aria-label="`Betten, ${haus.name}`"
    >
      <table class="w-full min-w-[820px] table-fixed tabular-nums">
        <thead>
          <tr>
            <th
              rowspan="2"
              scope="col"
              class="w-[13%] border-b-2 border-slate-300 px-2.5 py-2 text-left align-bottom font-semibold dark:border-gray-700"
            >
              Bett
            </th>
            <th
              v-if="aufbau > 0"
              scope="colgroup"
              :colspan="aufbau"
              class="border-l px-1.5 pt-2 text-center text-[13px] font-medium text-slate-600 dark:text-gray-400"
              :class="linie(0)"
            >
              Aufbau
            </th>
            <th
              scope="colgroup"
              :colspan="naechte.length - aufbau"
              class="border-l px-1.5 pt-2 text-center text-[13px] font-medium text-slate-600 dark:text-gray-400"
              :class="linie(aufbau)"
            >
              Veranstaltung
            </th>
          </tr>
          <tr>
            <th
              v-for="(nacht, i) in naechte"
              :key="i"
              data-nacht
              scope="col"
              class="border-b-2 border-l border-b-slate-300 px-1.5 pb-2 pt-0.5 text-center font-semibold dark:border-b-gray-700"
              :class="linie(i)"
            >
              {{ nachtName(nacht) }}
              <span class="block text-[13px] font-normal text-slate-600 dark:text-gray-400">{{ tagMonat(nacht) }}</span>
            </th>
          </tr>
        </thead>
        <tbody
          v-for="{ raum, text, zuWenig, zeilen } in raeume"
          :key="raum.id"
        >
          <tr>
            <th
              scope="rowgroup"
              :colspan="naechte.length + 1"
              class="px-2.5 pb-[7px] pt-3.5 text-left text-[16px] font-semibold"
            >
              <span class="sticky left-2.5 inline-flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                {{ raum.name }}
                <span class="text-[14px] font-normal text-slate-600 dark:text-gray-400">{{ text }}</span>
                <Badge
                  v-for="fehlt in zuWenig"
                  :key="fehlt"
                  color="danger"
                  :text="fehlt"
                />
              </span>
            </th>
          </tr>
          <tr
            v-for="(zeile, i) in zeilen"
            :key="i"
            :class="[
              !zeile.bett ? 'rot' : i % 2 === 0 && 'hinterlegt',
              ueber === `${raum.id} ${zeile.bett}` && 'outline outline-2 -outline-offset-2 outline-primary-600',
            ]"
            @dragover="
              zeile.bett && passt(raum) && ($event.preventDefault(), (ueber = `${raum.id} ${zeile.bett}`))
            "
            @dragleave="ueber = undefined"
            @drop.prevent="zeile.bett && leg(raum, zeile.bett)"
          >
            <th
              scope="row"
              class="px-2.5 py-1 text-left"
              :class="zeile.bett ? 'font-normal' : 'font-semibold text-red-700 dark:text-red-300'"
            >
              {{ zeile.bett ? `Bett ${zeile.bett}` : 'kein Bett' }}
            </th>
            <td
              v-for="zelle in zeile.zellen"
              :key="zelle.start"
              :colspan="zelle.laenge"
              class="h-9 border-l px-1 py-1"
              :class="linie(zelle.start)"
            >
              <div
                v-if="zelle.person"
                class="flex h-7"
                :draggable="bearbeitbar"
                @dragstart="nimm(zelle.person, $event)"
                @dragend="gezogen = undefined"
              >
                <Balken
                  :text="name(zelle.person)"
                  :label="`${name(zelle.person)}, ${zeitText(zelle.person)}`"
                  :bearbeitbar="bearbeitbar"
                  :fehlt="!zeile.bett"
                  @greifen="(kante, event) => greifen(plan.personen.find(({ id }) => id === zelle.person!.id)!, zelle, kante, event)"
                  @click="bearbeitbar && (geoeffnet = zelle.person.id)"
                />
              </div>
              <span
                v-else-if="zeile.bett"
                class="block text-center text-[13px] text-slate-600 dark:text-gray-400"
                >frei</span
              >
            </td>
          </tr>
        </tbody>
        <tfoot>
          <tr class="fuss font-semibold">
            <th
              scope="row"
              class="border-t border-slate-300 px-2.5 py-2.5 text-left dark:border-gray-600"
            >
              Belegt
            </th>
            <td
              v-for="({ personen, betten }, i) in belegt"
              :key="i"
              class="border-l border-t border-t-slate-300 px-1 py-2.5 text-center dark:border-t-gray-600"
              :class="[linie(i), personen > betten && 'text-red-700 dark:text-red-400']"
            >
              {{ personen }} von {{ betten }}
            </td>
          </tr>
        </tfoot>
      </table>
    </div>
  </template>
  <PersonSheet
    v-if="person"
    :key="person.id"
    :crew="plan"
    :person="person"
    mit-bett
    @close="geoeffnet = undefined"
  />
</template>

<style scoped>
.hinterlegt > * {
  @apply bg-slate-50 dark:bg-slate-800;
}
.rot > * {
  @apply bg-red-50 dark:bg-red-950;
}
.fuss > * {
  @apply bg-slate-100 dark:bg-slate-800;
}
@media (max-width: 767px) {
  /* Beim Wischen bleibt stehen, um welches Bett es geht */
  tbody th[scope='row'],
  tfoot th {
    @apply sticky left-0 z-[2];
  }
  tr:not(.hinterlegt, .rot, .fuss) > th[scope='row'] {
    @apply bg-white dark:bg-gray-950;
  }
}
</style>
