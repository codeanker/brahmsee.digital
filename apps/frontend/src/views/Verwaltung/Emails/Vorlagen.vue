<script setup lang="ts">
import { PlusIcon } from '@heroicons/vue/24/outline'
import { useQuery } from '@tanstack/vue-query'
import { computed } from 'vue'

import { apiClient } from '@/api'
import Button from '@/components/UIComponents/Button.vue'
import Loading from '@/components/UIComponents/Loading.vue'
import type { MailKnoten } from '@codeanker/api'
import EmailsRahmen from './EmailsRahmen.vue'
import { titelbildUrl } from './mailbild'
import { useBereich, useVorlagen } from './useEmails'

const { bereich, optionen, adresse } = useBereich()
const { data } = useVorlagen()
const { data: aussehen } = useQuery({
  queryKey: ['email', 'aussehen', bereich],
  queryFn: () => apiClient.email.aussehen.query({ veranstaltungId: bereich.value.veranstaltungId! }),
})

const farbe = computed(() => aussehen.value?.aussehen.farbe)
const hat = (inhalt: MailKnoten[], art: string) => inhalt.some(({ type }) => type === art)
</script>

<template>
  <EmailsRahmen beschreibung="Vorlagen gelten für alle Veranstaltungen. Gliederungen können sie verwenden, aber nicht ändern.">
    <template
      v-if="data?.darfAendern"
      #aktionen
    >
      <Button
        class="flex items-center"
        :to="{ name: 'E-Mail Vorlage', params: { ...bereich, vorlageId: 'neu' } }"
      >
        <PlusIcon class="size-5" />
        <span>Neue Vorlage</span>
      </Button>
    </template>
    <Loading v-if="!data" />
    <p v-else-if="data.vorlagen.length === 0">Es gibt noch keine Vorlagen.</p>
    <ul
      v-else
      class="mb-0 grid grid-cols-1 gap-[18px] sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4"
    >
      <li
        v-for="vorlage in data.vorlagen"
        :key="vorlage.id"
        class="flex flex-col overflow-hidden rounded-xl border border-gray-200 dark:border-gray-700"
      >
        <!-- Miniatur, für Screenreader stehen Name und Beschreibung darunter -->
        <div
          class="flex h-48 justify-center overflow-hidden border-b border-gray-200 bg-slate-100 pt-4 dark:border-gray-700 dark:bg-slate-800"
          aria-hidden="true"
        >
          <div class="h-full w-[200px] overflow-hidden rounded-t-lg bg-white text-primary-950">
            <div
              class="h-5"
              :style="{ backgroundColor: farbe }"
            />
            <img
              v-if="titelbildUrl(vorlage.titelbild, aussehen?.aussehen.titelbild)"
              :src="titelbildUrl(vorlage.titelbild, aussehen?.aussehen.titelbild)"
              alt=""
              class="h-[62px] w-full object-cover"
            />
            <div class="flex flex-col gap-[7px] px-3.5 pt-3">
              <span
                v-if="hat(vorlage.inhalt.content, 'heading')"
                class="mb-0.5 text-[13px] font-semibold leading-4"
                >{{ vorlage.name }}</span
              >
              <span class="h-1 w-full rounded bg-slate-300" />
              <span class="h-1 w-11/12 rounded bg-slate-300" />
              <span class="h-1 w-8/12 rounded bg-slate-300" />
              <span
                v-if="hat(vorlage.inhalt.content, 'schaltflaeche')"
                class="mt-1 h-4 w-16 rounded"
                :style="{ backgroundColor: farbe }"
              />
            </div>
          </div>
        </div>
        <div class="flex grow flex-col p-4">
          <h2 class="mb-1.5 text-base font-semibold">{{ vorlage.name }}</h2>
          <p class="mb-3 grow text-sm text-slate-600 dark:text-gray-400">{{ vorlage.beschreibung }}</p>
          <div class="flex flex-wrap gap-2">
            <Button
              v-if="optionen?.darf.schreiben"
              color="secondary"
              :aria-label="`Vorlage „${vorlage.name}“ verwenden`"
              :to="{ ...adresse('E-Mail schreiben'), query: { vorlage: vorlage.id } }"
              >Verwenden</Button
            >
            <Button
              v-if="data.darfAendern"
              color="outline"
              :aria-label="`Vorlage „${vorlage.name}“ bearbeiten`"
              :to="{ name: 'E-Mail Vorlage', params: { ...bereich, vorlageId: vorlage.id } }"
              >Bearbeiten</Button
            >
          </div>
        </div>
      </li>
    </ul>
  </EmailsRahmen>
</template>
