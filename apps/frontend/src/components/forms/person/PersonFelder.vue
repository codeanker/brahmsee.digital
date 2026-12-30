<script lang="ts">
/** Angaben einer Person, die sich einzeln bearbeiten lassen */
export type PersonBereich = 'person' | 'kontakt' | 'notfall' | 'verpflegung'
</script>

<script setup lang="ts">
import { ref } from 'vue'

import { apiClient } from '@/api'
import AddressFields, { type IAddress } from '@/components/BasicInputs/AddressFields.vue'
import BasicTypeahead from '@/components/BasicInputs/BasicTypeahead.vue'
import Stammdaten, { type IStammdaten } from '@/components/forms/anmeldung/Stammdaten.vue'
import type { NahrungsmittelIntoleranz, RouterInput, RouterOutput } from '@codeanker/api'
import FormContactGeneral from './FormContactGeneral.vue'
import FormEssgewohnheitGeneral, { type IEssgewohnheiten } from './FormEssgewohnheitGeneral.vue'
import FormNotfallkontakteGeneral, { type INotfallKontakte } from './FormNotfallkontakteGeneral.vue'

type Person = RouterOutput['anmeldung']['detail']['person'] | RouterOutput['person']['get']

const props = defineProps<{
  person: Person
  bereiche: readonly PersonBereich[]
}>()

const zeigt = (bereich: PersonBereich) => props.bereiche.includes(bereich)

const stammdaten = ref<IStammdaten>({
  firstname: props.person.firstname,
  lastname: props.person.lastname,
  birthday: props.person.birthday,
  gender: props.person.gender ?? 'UNSPECIFIED',
})
const address = ref<IAddress>({
  street: props.person.address?.street ?? '',
  streetNumber: props.person.address?.streetNumber ?? '',
  zip: props.person.address?.zip ?? '',
  city: props.person.address?.city ?? '',
  country: props.person.address?.country ?? 'DE',
  position: { lat: props.person.address?.lat ?? 0, lon: props.person.address?.lon ?? 0 },
})
const gliederung = ref<{ id: string; name: string } | null>(props.person.gliederung)
const kontakt = ref({ email: props.person.email, telefon: props.person.telefon })
const notfall = ref<INotfallKontakte>({
  personen: props.person.notfallkontakte.map(({ firstname, lastname, telefon, istErziehungsberechtigt }) => ({
    firstname,
    lastname,
    telefon,
    istErziehungsberechtigt,
  })),
})
const hat = (art: NahrungsmittelIntoleranz) => props.person.nahrungsmittelIntoleranzen.includes(art)
const essen = ref<IEssgewohnheiten>({
  essgewohnheit: props.person.essgewohnheit ?? 'OMNIVOR',
  intoleranzen: {
    FRUCTOSE: hat('FRUCTOSE'),
    GLUTEN: hat('GLUTEN'),
    LAKTOSE: hat('LAKTOSE'),
    SCHWEIN: hat('SCHWEIN'),
  },
  weitereIntoleranzen: [...props.person.weitereIntoleranzen],
})

async function queryGliederungen(name: string) {
  return apiClient.gliederung.publicList.query({ filter: { name }, pagination: { take: 100, skip: 0 }, orderBy: [] })
}

async function speichern() {
  // Nur die gezeigten Angaben gehen an den Server, alles andere bleibt unberührt
  const data: RouterInput['person']['patch']['data'] = {}
  if (zeigt('person')) {
    const { birthday, ...namen } = stammdaten.value
    Object.assign(data, namen, {
      birthday: birthday ?? undefined,
      address: address.value,
      gliederungId: gliederung.value?.id,
    })
  }
  if (zeigt('kontakt')) Object.assign(data, kontakt.value)
  if (zeigt('notfall')) data.notfallkontaktPersonen = notfall.value.personen
  if (zeigt('verpflegung')) {
    const { essgewohnheit, intoleranzen, weitereIntoleranzen } = essen.value
    data.essgewohnheit = essgewohnheit
    data.weitereIntoleranzen = weitereIntoleranzen
    data.nahrungsmittelIntoleranzen = Object.entries(intoleranzen)
      .filter(([, aktiv]) => aktiv)
      .map(([art]) => art as NahrungsmittelIntoleranz)
  }
  if (Object.keys(data).length > 0) {
    await apiClient.person.patch.mutate({ id: props.person.id, data })
  }
}

defineExpose({ speichern })
</script>

<template>
  <template v-if="zeigt('person')">
    <Stammdaten v-model="stammdaten" />
    <AddressFields v-model="address" />
    <BasicTypeahead
      v-model="gliederung"
      :query="queryGliederungen"
      :input-formatter="(result) => result?.name"
      :result-formatter="(result) => result.name"
      :strict="true"
      required
      label="Gliederung"
      placeholder="Gliederung eingeben"
    />
  </template>

  <FormContactGeneral
    v-if="zeigt('kontakt')"
    v-model="kontakt"
  />

  <div v-if="zeigt('notfall')">
    <FormNotfallkontakteGeneral v-model="notfall" />
  </div>

  <template v-if="zeigt('verpflegung')">
    <!-- Mahlzeiten gehören zur Anmeldung und stehen nur dort über den Essgewohnheiten -->
    <slot />
    <div><FormEssgewohnheitGeneral v-model="essen" /></div>
  </template>
</template>
