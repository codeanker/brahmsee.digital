<script setup lang="ts">
import { EnvelopeOpenIcon, PencilSquareIcon } from '@heroicons/vue/24/outline'
import { useQuery } from '@tanstack/vue-query'
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'

import { apiClient } from '@/api'
import Button from '@/components/UIComponents/Button.vue'
import Card from '@/components/UIComponents/Card.vue'
import Dialog from '@/components/UIComponents/Dialog.vue'
import PageHeader from '@/components/UIComponents/PageHeader.vue'
import { useRouteTitle } from '@/composables/useRouteTitle'
import EmailListe from './EmailListe.vue'
import MailVorschau from './MailVorschau.vue'
import { zeitpunkt } from './stand'
import { useBereich } from './useEmails'

const { setTitle } = useRouteTitle()
setTitle('E-Mails')

const route = useRoute()
const { optionen, adresse } = useBereich()
const unterveranstaltungId = computed(() => route.params.unterveranstaltungId as string)

const { data: vomLandesverband } = useQuery({
  queryKey: ['email', 'vomLandesverband', unterveranstaltungId],
  queryFn: () => apiClient.email.vomLandesverband.query({ unterveranstaltungId: unterveranstaltungId.value }),
})
const offeneId = ref<string>()
const { data: offene, error } = useQuery({
  queryKey: ['email', 'vomLandesverband', unterveranstaltungId, offeneId],
  queryFn: () =>
    apiClient.email.vomLandesverbandGet.query({ unterveranstaltungId: unterveranstaltungId.value, id: offeneId.value! }),
  enabled: computed(() => offeneId.value !== undefined),
  retry: false,
})
</script>

<template>
  <div>
    <PageHeader
      title="E-Mails"
      :description="optionen?.gliederung ? `An die Teilnehmenden der ${optionen.gliederung.name} schreiben.` : undefined"
    >
      <Button
        v-if="optionen?.darf.schreiben"
        class="flex items-center"
        :to="adresse('E-Mail schreiben')"
      >
        <PencilSquareIcon class="size-5" />
        <span>E-Mail schreiben</span>
      </Button>
    </PageHeader>
    <EmailListe />
    <Card
      v-if="vomLandesverband?.length"
      title="Vom Landesverband"
      description="Damit ihr nicht doppelt schreibt."
      class="mt-6"
    >
      <ul class="mb-0">
        <li
          v-for="{ id, betreff, gesendetAm } in vomLandesverband"
          :key="id"
          class="flex items-center gap-3.5 border-t border-gray-200 py-3.5 last:pb-0 dark:border-gray-700"
        >
          <EnvelopeOpenIcon
            class="size-5 shrink-0 text-primary-700 dark:text-primary-400"
            aria-hidden="true"
          />
          <span class="min-w-0 grow">
            <span class="block font-medium">{{ betreff }}</span>
            <span class="block text-sm text-slate-600 dark:text-gray-400"
              >Vom Landesverband am {{ zeitpunkt(gesendetAm!, 'DD.MM.YYYY') }} an eure Teilnehmenden gesendet</span
            >
          </span>
          <Button
            color="outline"
            :aria-label="`${betreff} ansehen`"
            @click="offeneId = id"
            >Ansehen</Button
          >
        </li>
      </ul>
    </Card>
    <Dialog
      v-if="offeneId"
      :title="offene?.betreff ?? 'E-Mail vom Landesverband'"
      :description="offene?.gesendetAm ? `Vom Landesverband am ${zeitpunkt(offene.gesendetAm, 'DD.MM.YYYY')} gesendet` : ''"
      @close="offeneId = undefined"
    >
      <MailVorschau
        :html="offene?.html"
        start="rechner"
        :fehler="error ? 'Diese E-Mail ging nur an Familien, die auch in anderen Gliederungen angemeldet sind. Die Vorschau zeigt sie deshalb nicht.' : undefined"
      />
      <template #aktionen>
        <Button
          color="outline"
          @click="offeneId = undefined"
          >Schließen</Button
        >
      </template>
    </Dialog>
  </div>
</template>
