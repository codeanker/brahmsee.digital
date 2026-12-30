<script setup lang="ts">
import { useQuery } from '@tanstack/vue-query'
import { computed } from 'vue'

import { apiClient } from '@/api'
import AddressFields from '@/components/BasicInputs/AddressFields.vue'
import BasicInput from '@/components/BasicInputs/BasicInput.vue'
import BasicInputPhoneNumber from '@/components/BasicInputs/BasicInputPhoneNumber.vue'
import Stammdaten from '@/components/forms/anmeldung/Stammdaten.vue'
import ChipKnopf from '@/components/UIComponents/ChipKnopf.vue'
import { loggedInAccount } from '@/composables/useAuthentication'
import { formatAge } from '@/helpers/formatAge'
import { emailValid } from '@codeanker/validation/rules'
import { entwurfAusFamilie, entwurfAusPerson, type Entwurf } from './entwurf'
import Notfallkontakte from './Notfallkontakte.vue'

const props = defineProps<{
  veranstaltungId: string
  beginn: Date
  /** Die Crew meldet sich selbst an und nennt den Notfallkontakt gleich mit */
  crew?: boolean
}>()
const entwurf = defineModel<Entwurf>({ required: true })

const { data: personen } = useQuery({
  queryKey: ['person', 'eigeneList'],
  queryFn: () => apiClient.person.eigeneList.query(),
  enabled: computed(() => !!loggedInAccount.value),
})
const selbst = computed(() => personen.value?.find(({ istSelbst }) => istSelbst))
const laden = (id: string) => apiClient.person.get.query({ id })

async function waehle(id?: string) {
  if (id) entwurf.value = entwurfAusPerson(await laden(id))
  else if (selbst.value) entwurf.value = entwurfAusFamilie(await laden(selbst.value.id))
}

const alter = computed(() => {
  const { birthday } = entwurf.value.stammdaten
  return birthday ? `${formatAge(birthday, props.beginn)} ${props.crew ? 'bei der Veranstaltung' : 'bei der Abfahrt'}` : undefined
})
</script>

<template>
  <fieldset v-if="personen?.length">
    <legend class="mb-2 font-medium">Aus deinem Profil</legend>
    <div class="flex flex-wrap gap-2">
      <ChipKnopf
        v-for="{ id, firstname, istSelbst, angemeldetFuer } in personen"
        :key="id"
        :aktiv="entwurf.personId === id"
        :disabled="angemeldetFuer.includes(veranstaltungId)"
        class="disabled:cursor-not-allowed disabled:opacity-60"
        @click="waehle(id)"
      >
        {{ firstname }}{{ istSelbst ? ' (du)' : '' }}{{ angemeldetFuer.includes(veranstaltungId) ? ', schon angemeldet' : '' }}
      </ChipKnopf>
      <ChipKnopf
        :aktiv="!entwurf.personId"
        @click="waehle()"
        >Neue Person</ChipKnopf
      >
    </div>
  </fieldset>

  <Stammdaten
    v-model="entwurf.stammdaten"
    :geburtsdatum-hinweis="alter"
  />

  <h2 class="mb-0 mt-1.5 text-[16px] font-[650] leading-[23px]">Adresse</h2>
  <AddressFields
    :key="entwurf.personId"
    v-model="entwurf.address"
    kompakt
  />

  <h2 class="mb-0 mt-1.5 text-[16px] font-[650] leading-[23px]">So erreichen wir dich</h2>
  <div class="grid gap-3.5 sm:grid-cols-2">
    <div>
      <BasicInput
        v-model="entwurf.kontakt.email"
        type="email"
        label="Deine E-Mail-Adresse"
        :rules="[emailValid]"
        required
      />
      <p class="mb-0 mt-1.5 text-[13px] leading-[18px] text-slate-600 dark:text-gray-400">
        Hierhin schicken wir Bestätigung und Ticket.
      </p>
    </div>
    <BasicInputPhoneNumber
      v-model="entwurf.kontakt.telefon"
      label="Deine Telefonnummer"
      required
    />
  </div>

  <template v-if="crew">
    <h2 class="mb-0 mt-1.5 text-[16px] font-[650] leading-[23px]">Wen rufen wir im Notfall an?</h2>
    <Notfallkontakte
      v-model="entwurf"
      ohne-sorgerecht
    />
  </template>
</template>
