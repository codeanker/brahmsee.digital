<script lang="ts">
export type IAddress = {
  street: string
  streetNumber: string
  zip: string
  city: string
  country?: string
  position?: { lat: number; lon: number }
  valid?: boolean
}
</script>

<script setup lang="ts">
import { computed, ref } from 'vue'

import { apiClient } from '@/api'
import { Countries } from '@codeanker/interfaces/enums'
import BasicInput from './BasicInput.vue'
import BasicTypeahead from './BasicTypeahead.vue'

const props = defineProps<{
  /** Die Adresse darf ganz fehlen. Wer anfängt, füllt sie aber vollständig aus. */
  optional?: boolean
  /** Nur die Suche zeigen, die einzelnen Felder erst auf Wunsch */
  kompakt?: boolean
}>()

const address = defineModel<IAddress>({ required: true })

const pflicht = computed(
  () => !props.optional || [address.value.street, address.value.streetNumber, address.value.zip, address.value.city].some(Boolean)
)

/** Ein Treffer füllt die Felder darunter, sie bleiben danach änderbar */
const treffer = ref<IAddress | string | null | undefined>(vorhandene())
function vorhandene() {
  const { street, city } = address.value
  return props.kompakt && street && city ? address.value : undefined
}
const vonHand = ref(false)
const zeigtFelder = computed(() => !props.kompakt || vonHand.value)

const ausgewaehlt = (wert: unknown) =>
  (wert !== null && typeof wert === 'object') || 'Wähle eine Adresse aus der Liste oder trage sie von Hand ein.'

async function suchen(query: string): Promise<IAddress[]> {
  if (query.trim().length < 3) return []
  return apiClient.address.findAddress.query({ query, country: address.value.country })
}

function uebernehmen(gefunden: unknown) {
  if (gefunden === null || typeof gefunden !== 'object') return
  const { street, streetNumber, zip, city, position } = gefunden as IAddress
  address.value = {
    ...address.value,
    street,
    streetNumber: streetNumber || address.value.streetNumber,
    zip,
    city,
    position,
    valid: true,
  }
  // Zu einer Straße ohne Nummer fehlt noch etwas
  if (!address.value.streetNumber) vonHand.value = true
}

// Nach einer Änderung von Hand passt die gefundene Position nicht mehr
function setzen(feld: 'street' | 'streetNumber' | 'zip' | 'city' | 'country', wert: unknown) {
  address.value = { ...address.value, [feld]: String(wert ?? ''), position: undefined, valid: false }
}

// Solange getippt wird, steht im Feld der Text selbst
const formatieren = (a?: IAddress | string | null) =>
  a && typeof a === 'object' ? `${a.street}${a.streetNumber ? ` ${a.streetNumber}` : ''}, ${a.zip} ${a.city}` : (a ?? '')

type Land = { ISO: string; nameDE: string }
const laender: Land[] = Object.values(Countries)
const land = computed(() => laender.find(({ ISO }) => ISO === address.value.country))
const laenderSuchen = (query: string) =>
  Promise.resolve(laender.filter(({ nameDE }) => nameDE.toLowerCase().includes(query.toLowerCase())))
</script>

<template>
  <div class="felder flex flex-col gap-x-3.5 gap-y-5">
    <div>
      <BasicTypeahead
        v-model="treffer"
        name="adresse-suchen"
        label="Adresse suchen"
        placeholder="Straße, Postleitzahl oder Ort eingeben"
        :required="!zeigtFelder"
        :rules="zeigtFelder ? [] : [ausgewaehlt]"
        :query="suchen"
        :input-formatter="formatieren"
        :result-formatter="formatieren"
        @update:model-value="uebernehmen"
      />
      <p class="mb-0 mt-1.5 text-sm text-slate-600 dark:text-gray-400">
        <template v-if="zeigtFelder">Nicht gefunden? Trage die Adresse unten von Hand ein.</template>
        <template v-else>
          Nicht gefunden?
          <button
            type="button"
            class="link"
            @click="vonHand = true"
          >
            Trage sie von Hand ein.
          </button>
        </template>
      </p>
    </div>
    <template v-if="zeigtFelder">
      <div class="kurzes-feld strasse-zeile grid grid-cols-[minmax(0,1fr)_120px] sm:grid-cols-[2fr_1fr] gap-3.5">
        <BasicInput
          :model-value="address.street"
          label="Straße"
          :required="pflicht"
          @update:model-value="setzen('street', $event)"
        />
        <BasicInput
          :model-value="address.streetNumber"
          label="Hausnummer"
          :required="pflicht"
          @update:model-value="setzen('streetNumber', $event)"
        />
      </div>
      <div class="kurzes-feld ort-zeile grid grid-cols-[1fr_2fr] gap-3.5">
        <BasicInput
          :model-value="address.zip"
          label="Postleitzahl"
          :required="pflicht"
          @update:model-value="setzen('zip', $event)"
        />
        <BasicInput
          :model-value="address.city"
          label="Ort"
          :required="pflicht"
          @update:model-value="setzen('city', $event)"
        />
      </div>
      <BasicTypeahead
        :model-value="land"
        class="kurzes-feld"
        name="land"
        label="Land"
        strict
        :required="pflicht"
        :query="laenderSuchen"
        :input-formatter="(l) => l?.nameDE"
        :result-formatter="(l) => l.nameDE"
        @update:model-value="(l) => l && typeof l === 'object' && setzen('country', (l as Land).ISO)"
      />
    </template>
  </div>
</template>
