<script setup lang="ts">
import { computed, ref } from 'vue'

import BasicCheckbox from '@/components/BasicInputs/BasicCheckbox.vue'
import BasicTextArea from '@/components/BasicInputs/BasicTextArea.vue'
import SanitizedHtml from '@/components/UIComponents/SanitizedHtml.vue'
import Sheet from '@/components/UIComponents/Sheet.vue'
import type { OeffentlicheAusschreibung } from '@/composables/useOeffentlicheAusschreibung'
import {
  EssgewohnheitMapping,
  getEnumOptions,
  NahrungsmittelIntoleranzMapping,
  type CustomField,
} from '@codeanker/api'
import { dayjs } from '@codeanker/helpers'
import { antwortAuf, type Entwurf } from './entwurf'

const props = defineProps<{ ausschreibung: OeffentlicheAusschreibung; fragen: CustomField[] }>()
const emit = defineEmits<{ aendern: [schritt: number] }>()
const entwurf = defineModel<Entwurf>({ required: true })
const antwort = (frage: CustomField) => {
  const wert = antwortAuf(frage, entwurf.value.antworten)
  if (typeof wert === 'boolean') return wert ? 'Ja' : 'Nein'
  return wert === undefined || wert === '' ? 'Keine Angabe' : String(wert)
}

const abschnitte = computed(() => {
  const { stammdaten, address, kontakt, essen, notfall } = entwurf.value
  const unvertraeglich = [
    ...getEnumOptions(NahrungsmittelIntoleranzMapping)
      .filter(({ value }) => essen.intoleranzen[value])
      .map(({ label }) => label),
    ...essen.weitereIntoleranzen,
  ]
  return [
    {
      titel: 'Kind',
      schritt: 1,
      zeilen: [
        ['Name', `${stammdaten.firstname} ${stammdaten.lastname}`],
        ['Geburtsdatum', dayjs(stammdaten.birthday).format('D. MMMM YYYY')],
        ['Adresse', `${address.street} ${address.streetNumber}, ${address.zip} ${address.city}`],
        ['Deine E-Mail-Adresse', kontakt.email],
        ['Deine Telefonnummer', kontakt.telefon],
      ],
    },
    {
      titel: 'Verpflegung',
      schritt: 2,
      zeilen: [
        ['Essgewohnheit', essen.essgewohnheit ? EssgewohnheitMapping[essen.essgewohnheit].human : ''],
        ['Unverträglichkeiten', unvertraeglich.join(', ') || 'Keine'],
      ],
    },
    {
      titel: 'Notfallkontakte',
      schritt: 3,
      zeilen: notfall.personen.map((k) => [`${k.firstname} ${k.lastname}`, k.telefon]),
    },
    {
      titel: 'Fragen der Gliederung',
      schritt: 3,
      zeilen: props.fragen.map((frage) => [frage.name, antwort(frage)]),
    },
  ].filter(({ zeilen }) => zeilen.length > 0)
})

// Die Zustimmung gilt nur für diesen Moment und steht deshalb nicht im Zwischenstand
const zugestimmt = ref(false)
const gelesen = ref(false)
const offen = ref<'bedingungen' | 'datenschutz'>()
</script>

<template>
  <section
    v-for="{ titel, schritt, zeilen } in abschnitte"
    :key="titel"
    :aria-label="titel"
  >
    <div class="mb-2 flex items-center justify-between">
      <h2 class="mb-0 text-[16px] font-[650] leading-[23px]">{{ titel }}</h2>
      <button
        type="button"
        class="link font-medium"
        :aria-label="`${titel} ändern`"
        @click="emit('aendern', schritt)"
      >
        Ändern
      </button>
    </div>
    <dl class="mb-0">
      <div
        v-for="([name, wert], index) in zeilen"
        :key="index"
        class="grid min-h-[42px] grid-cols-2 items-center gap-3 rounded-lg px-3 py-1.5 odd:bg-slate-50 dark:odd:bg-slate-800"
      >
        <dt class="font-medium">{{ name }}</dt>
        <dd class="mb-0 break-words [overflow-wrap:anywhere]">{{ wert }}</dd>
      </div>
    </dl>
  </section>

  <BasicTextArea
    v-model="entwurf.bemerkung"
    label="Bemerkung"
    placeholder="zum Beispiel eine spätere Ankunft"
    :rows="2"
  />

  <div class="flex flex-col gap-3">
    <BasicCheckbox
      v-model="zugestimmt"
      name="Teilnahmebedingungen"
      required
    >
      Ich stimme den
      <button
        type="button"
        class="link"
        @click="offen = 'bedingungen'"
      >
        Teilnahmebedingungen
      </button>
      zu.
    </BasicCheckbox>
    <BasicCheckbox
      v-model="gelesen"
      name="Hinweise zum Datenschutz"
      required
    >
      Ich habe die
      <button
        type="button"
        class="link"
        @click="offen = 'datenschutz'"
      >
        Hinweise zum Datenschutz
      </button>
      gelesen.
    </BasicCheckbox>
  </div>

  <Sheet
    :open="!!offen"
    :title="offen === 'bedingungen' ? 'Teilnahmebedingungen' : 'Hinweise zum Datenschutz'"
    @update:open="offen = undefined"
  >
    <div class="overflow-y-auto px-7 pb-7">
      <template v-if="offen === 'bedingungen'">
        <SanitizedHtml
          class="prose dark:prose-invert"
          :html="ausschreibung.veranstaltung.teilnahmeBedingungenPublic"
        />
        <template v-if="ausschreibung.bedingungen">
          <h3 class="mb-2 mt-6 text-lg font-semibold">Zusätzlich bei {{ ausschreibung.gliederung.name }}</h3>
          <SanitizedHtml
            class="prose dark:prose-invert"
            :html="ausschreibung.bedingungen"
          />
        </template>
      </template>
      <SanitizedHtml
        v-else
        class="prose dark:prose-invert"
        :html="ausschreibung.veranstaltung.datenschutz"
      />
    </div>
  </Sheet>
</template>
