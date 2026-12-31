<script setup lang="ts">
import { ArrowPathIcon, DocumentDuplicateIcon, PencilSquareIcon } from '@heroicons/vue/24/outline'
import { useQuery } from '@tanstack/vue-query'
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'

import { apiClient } from '@/api'
import BasicInput from '@/components/BasicInputs/BasicInput.vue'
import Badge from '@/components/UIComponents/Badge.vue'
import Button from '@/components/UIComponents/Button.vue'
import Card from '@/components/UIComponents/Card.vue'
import DatenListe from '@/components/UIComponents/DatenListe.vue'
import ExportKnopf from '@/components/UIComponents/ExportKnopf.vue'
import FormDialog from '@/components/UIComponents/FormDialog.vue'
import KartenTabelle from '@/components/UIComponents/KartenTabelle.vue'
import Kennzahlen from '@/components/UIComponents/Kennzahlen.vue'
import Loading from '@/components/UIComponents/Loading.vue'
import PageHeader from '@/components/UIComponents/PageHeader.vue'
import { useRouteTitle } from '@/composables/useRouteTitle'
import { useSpeichern } from '@/composables/useSpeichern'
import { exportLink } from '@/helpers/exportLink'
import type { RouterOutput } from '@codeanker/api'
import MailVorschau from './MailVorschau.vue'
import { adressenText, standBadge, zeitpunkt } from './stand'
import { useBereich, useMailVorschau, useRundmail, useVorlagen } from './useEmails'

const { setTitle } = useRouteTitle()
setTitle('E-Mail')

const route = useRoute()
const { bereich, inGliederung, optionen, adresse } = useBereich()
const id = computed(() => route.params.rundmailId as string)
const { data: rundmail } = useRundmail(id)
const { data: vorlagen } = useVorlagen()

const { data: nichtZugestellt } = useQuery({
  queryKey: ['email', 'nichtZugestellt', id],
  queryFn: () => apiClient.email.nichtZugestellt.query({ id: id.value }),
})

const beschreibung = computed(() => {
  if (!rundmail.value) return undefined
  const { gesendetAm, geplantFuer } = rundmail.value
  if (gesendetAm) return `Gesendet am ${zeitpunkt(gesendetAm, 'D. MMMM YYYY')}`
  return geplantFuer ? `Geplant für ${zeitpunkt(geplantFuer, 'D. MMMM YYYY, HH:mm')} Uhr` : 'Noch nicht gesendet'
})
const zahlen = computed(() => {
  const { adressen = 0, zugestellt = 0, gesendet = 0, fehler = 0 } = rundmail.value?.zustellung ?? {}
  const wartet = adressen - zugestellt - gesendet - fehler
  return [
    { text: 'Adressen', wert: adressen },
    ...(zugestellt > 0 || gesendet === 0 ? [{ text: 'zugestellt', wert: zugestellt, farbe: 'gut' as const }] : []),
    // Ohne Rückmeldung von SendGrid steht nur fest, dass die E-Mail raus ist
    ...(gesendet > 0 ? [{ text: 'gesendet', wert: gesendet, farbe: 'gut' as const }] : []),
    ...(wartet > 0 ? [{ text: 'noch unterwegs', wert: wartet }] : []),
    ...(fehler > 0 ? [{ text: 'nicht zugestellt', wert: fehler, farbe: 'schlecht' as const }] : []),
  ]
})
const versand = computed(() => {
  if (!rundmail.value) return []
  const { absender, an, gesendetAm, geplantFuer, gesendetVon, geschriebenVon, antwortAn, anhaenge } = rundmail.value
  return [
    { name: 'Von', wert: absender },
    { name: 'An', wert: an },
    ...(antwortAn ? [{ name: 'Antworten an', wert: antwortAn }] : []),
    ...(gesendetAm ? [{ name: 'Gesendet', wert: `${zeitpunkt(gesendetAm, 'D. MMMM YYYY, HH:mm')} Uhr` }] : []),
    ...(!gesendetAm && geplantFuer ? [{ name: 'Geplant für', wert: `${zeitpunkt(geplantFuer, 'D. MMMM YYYY, HH:mm')} Uhr` }] : []),
    ...(gesendetVon ? [{ name: gesendetAm ? 'Gesendet von' : 'Geplant von', wert: gesendetVon }] : []),
    ...(geschriebenVon && geschriebenVon !== gesendetVon ? [{ name: 'Geschrieben von', wert: geschriebenVon }] : []),
    ...(anhaenge.length > 0 ? [{ name: 'Anhang', wert: anhaenge.map(({ name }) => name).join(', ') }] : []),
  ]
})

const { vorschau, fehler } = useMailVorschau(
  'bericht',
  computed(() => {
    if (!rundmail.value) return undefined
    const { auswahl, programmhinweis, betreff, vorschautext, inhalt, titelbild } = rundmail.value
    return { bereich: bereich.value, auswahl, programmhinweis, nachricht: { betreff, vorschautext, inhalt, titelbild }, id: id.value }
  }),
  (eingabe) => apiClient.email.vorschau.mutate(eingabe)
)

type Eintrag = RouterOutput['email']['nichtZugestellt'][number]
const aenderung = ref<Eintrag & { neu: string }>()
const laedt = [['email']]
const { mutate: aendern, isPending: aendert } = useSpeichern(
  ({ id: empfaengerId, neu }: { id: string; neu: string }) => apiClient.email.adresseAendern.mutate({ empfaengerId, email: neu }),
  {
    laedt,
    erfolg: 'Adresse geändert',
    fehler: 'Die Adresse konnte nicht geändert werden.',
    danach: () => (aenderung.value = undefined),
  }
)
const { mutate: nochmal, isPending: sendet } = useSpeichern(() => apiClient.email.nochmalSenden.mutate({ id: id.value }), {
  laedt,
  erfolg: ({ adressen }) => `Die E-Mail geht noch einmal an ${adressenText(adressen)}.`,
  fehler: 'Die E-Mail konnte nicht gesendet werden.',
})
</script>

<template>
  <Loading v-if="!rundmail || !optionen" />
  <div v-else>
    <PageHeader
      :title="rundmail.betreff || 'Ohne Betreff'"
      :description="beschreibung"
    >
      <template #badge>
        <Badge v-bind="standBadge(rundmail.zustellung)" />
      </template>
      <Button
        v-if="vorlagen?.darfAendern && !inGliederung"
        color="secondary"
        class="flex items-center"
        :to="{ name: 'E-Mail Vorlage', params: { ...bereich, vorlageId: 'neu' }, query: { aus: id } }"
      >
        <DocumentDuplicateIcon class="size-5" />
        <span>Als Vorlage speichern</span>
      </Button>
      <Button
        v-if="optionen.darf.schreiben"
        color="outline"
        class="flex items-center"
        :to="{ ...adresse('E-Mail schreiben'), query: { kopie: id } }"
      >
        <PencilSquareIcon class="size-5" />
        <span>Kopieren und neu schreiben</span>
      </Button>
    </PageHeader>
    <div class="grid grid-cols-1 items-start gap-5 xl:grid-cols-vorschau">
      <div class="flex min-w-0 flex-col gap-5">
        <Kennzahlen
          v-if="rundmail.gesendetAm"
          class="!mb-0"
          :zahlen="zahlen"
        />
        <Card
          v-if="nichtZugestellt?.length"
          title="Nicht zugestellt"
          description="Nach der Korrektur kannst du die E-Mail noch einmal senden."
        >
          <ul class="mb-4 md:hidden">
            <li
              v-for="eintrag in nichtZugestellt"
              :key="eintrag.id"
              class="border-t border-gray-200 py-3 dark:border-gray-700"
            >
              <span class="block font-medium">{{ eintrag.name }}</span>
              <span class="block [overflow-wrap:anywhere] text-slate-600 dark:text-gray-400">{{ eintrag.email }}</span>
              <span class="block text-slate-600 dark:text-gray-400">{{ eintrag.grund }}</span>
              <Button
                v-if="eintrag.aenderbar && optionen.darf.anmeldungen && optionen.darf.schreiben"
                color="outline"
                class="mt-2"
                :aria-label="`Adresse von ${eintrag.name} ändern`"
                @click="aenderung = { ...eintrag, neu: eintrag.email }"
                >Adresse ändern</Button
              >
            </li>
          </ul>
          <KartenTabelle
            class="mb-4 max-md:hidden"
            :spalten="[{ name: 'Person' }, { name: 'E-Mail' }, { name: 'Grund' }, { name: 'Aktion', versteckt: true }]"
          >
            <tr
              v-for="eintrag in nichtZugestellt"
              :key="eintrag.id"
            >
              <td>{{ eintrag.name }}</td>
              <td class="[overflow-wrap:anywhere]">{{ eintrag.email }}</td>
              <td>{{ eintrag.grund }}</td>
              <td class="text-right">
                <Button
                  v-if="eintrag.aenderbar && optionen.darf.anmeldungen && optionen.darf.schreiben"
                  color="outline"
                  class="whitespace-nowrap"
                  :aria-label="`Adresse von ${eintrag.name} ändern`"
                  @click="aenderung = { ...eintrag, neu: eintrag.email }"
                  >Adresse ändern</Button
                >
              </td>
            </tr>
          </KartenTabelle>
          <div class="flex flex-wrap gap-2">
            <Button
              v-if="optionen.darf.senden"
              class="flex items-center"
              :disabled="sendet"
              @click="nochmal()"
            >
              <ArrowPathIcon class="size-5" />
              <span>{{ nichtZugestellt.length === 1 ? 'Noch einmal senden' : `An diese ${nichtZugestellt.length} noch einmal senden` }}</span>
            </Button>
            <ExportKnopf
              v-if="optionen.darf.adressen"
              :href="exportLink('sheet/rundmail', { rundmail: id, ...bereich })"
            />
          </div>
        </Card>
        <Card title="Versand">
          <DatenListe :daten="versand" />
        </Card>
      </div>
      <MailVorschau
        :html="vorschau?.html"
        :fehler="fehler"
        :beschreibung="vorschau ? `So kommt die E-Mail bei ${vorschau.bei} an.` : undefined"
      />
    </div>
    <FormDialog
      v-if="aenderung"
      title="Adresse ändern"
      :description="`Gilt für die Anmeldung von ${aenderung.name} und für diese E-Mail.`"
      :saving="aendert"
      @submit="aendern(aenderung)"
      @close="aenderung = undefined"
    >
      <BasicInput
        v-model="aenderung.neu"
        type="email"
        label="E-Mail"
        required
      />
    </FormDialog>
  </div>
</template>
