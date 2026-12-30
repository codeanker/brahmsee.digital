<script setup lang="ts">
import { InformationCircleIcon, PlusIcon } from '@heroicons/vue/24/outline'
import { ref } from 'vue'

import RolleVergeben from '@/components/rollen/RolleVergeben.vue'
import VergabenTable from '@/components/rollen/VergabenTable.vue'
import Button from '@/components/UIComponents/Button.vue'
import PageHeader from '@/components/UIComponents/PageHeader.vue'
import { eigeneGliederung } from '@/composables/useAuthentication'
import { useRouteTitle } from '@/composables/useRouteTitle'
import { useZugriffsanfragen } from '@/composables/useZugriffsanfragen'
import AnfrageKarte from './AnfrageKarte.vue'

const { setTitle } = useRouteTitle()
setTitle('Berechtigungen')

const { data: anfragen } = useZugriffsanfragen()
const einladen = ref(false)
</script>

<template>
  <p v-if="!eigeneGliederung">Du verwaltest zurzeit keine Gliederung.</p>
  <template v-else>
    <PageHeader
      title="Berechtigungen"
      :description="`Gliederung Admin darf Anmeldungen der ${eigeneGliederung.name} bearbeiten, Betreuung darf sie nur lesen.`"
    >
      <Button
        class="flex items-center"
        @click="einladen = true"
      >
        <PlusIcon class="size-5" />
        <span>Person einladen</span>
      </Button>
    </PageHeader>

    <section
      v-if="anfragen && anfragen.length > 0"
      class="mb-8"
      aria-labelledby="offene-anfragen"
    >
      <h2
        id="offene-anfragen"
        class="mb-3 text-lg font-semibold"
      >
        {{ anfragen.length === 1 ? 'Offene Anfrage' : 'Offene Anfragen' }}
      </h2>
      <ul class="flex flex-col gap-3">
        <AnfrageKarte
          v-for="anfrage in anfragen"
          :key="anfrage.id"
          :anfrage="anfrage"
        />
      </ul>
    </section>

    <section aria-labelledby="mit-zugriff">
      <h2
        id="mit-zugriff"
        class="mb-1 text-lg font-semibold"
      >
        Personen mit Zugriff
      </h2>
      <VergabenTable
        ansicht="gliederung"
        :ausschnitt="{ gliederungId: eigeneGliederung.id }"
      />
    </section>

    <p
      class="mb-0 mt-5 flex gap-3 rounded-xl border border-gray-200 bg-slate-50 px-[18px] py-3.5 dark:border-gray-700 dark:bg-slate-900"
    >
      <InformationCircleIcon
        class="size-5 shrink-0 text-primary-700 dark:text-primary-400"
        aria-hidden="true"
      />
      <span class="max-w-[720px]"
        >Weise neue Verantwortliche auf ihre Pflichten beim Datenschutz hin. Sie sehen auch Gesundheitsangaben und
        Notfallkontakte.</span
      >
    </p>

    <RolleVergeben
      v-if="einladen"
      title="Person einladen"
      :gliederung="eigeneGliederung"
      @close="einladen = false"
    />
  </template>
</template>
