<script setup lang="ts">
import { apiClient } from '@/api'
import BasicAddressPicker, { type IAddress } from './BasicAddressPicker.vue'

const address = defineModel<IAddress>({ required: true })

function addressFind({ query }: { query: string }) {
  const { zip, city, street, streetNumber, country } = address.value
  return apiClient.address.findAddress.query({ query, zip, city, street, streetNumber, country })
}
</script>

<template>
  <BasicAddressPicker
    label="Adresse"
    country-label="Land"
    city-label="Ort"
    zip-label="Postleitzahl"
    street-label="Straße"
    house-number-label="Hausnummer"
    autocomplete-label="Intelligente Suche"
    manual-entry-label="Adresse nicht gefunden? Manuell eingeben"
    :address-find="addressFind"
    :country-formatter="(country) => country.name"
    :validation="true"
    required
    :include-non-independent-countries="true"
    :country="address.country"
    :ort="address.city"
    :plz="address.zip"
    :strasse="address.street"
    :hausnummer="address.streetNumber"
    :is-valid-address="address.valid"
    :street="address.street"
    :street-number="address.streetNumber"
    :zip="address.zip"
    :city="address.city"
    :position="address.position"
    @update:country="address.country = $event ?? ''"
    @update:city="address.city = $event ?? ''"
    @update:zip="address.zip = $event ?? ''"
    @update:street="address.street = $event ?? ''"
    @update:street-number="address.streetNumber = $event ?? ''"
    @update:position="address.position = $event"
    @update:is-valid-address="address.valid = $event"
  />
</template>
