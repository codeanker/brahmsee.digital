<script setup lang="ts">
import { PencilSquareIcon, PlusIcon } from '@heroicons/vue/24/outline'
import { useQuery } from '@tanstack/vue-query'
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'

import { apiClient } from '@/api'
import RolleVergeben from '@/components/rollen/RolleVergeben.vue'
import Hinweis from '@/components/UIComponents/Hinweis.vue'
import Badge from '@/components/UIComponents/Badge.vue'
import BelegungsBalken from '@/components/UIComponents/BelegungsBalken.vue'
import Button from '@/components/UIComponents/Button.vue'
import Card from '@/components/UIComponents/Card.vue'
import ConfirmDialog from '@/components/UIComponents/ConfirmDialog.vue'
import DatenListe from '@/components/UIComponents/DatenListe.vue'
import GliederungLogo from '@/components/UIComponents/GliederungLogo.vue'
import KartenTabelle from '@/components/UIComponents/KartenTabelle.vue'
import PageHeader from '@/components/UIComponents/PageHeader.vue'
import UserLogo from '@/components/UIComponents/UserLogo.vue'
import { darf, darfPlattform, istSystemAdmin } from '@/composables/useRechte'
import { useRouteTitle } from '@/composables/useRouteTitle'
import { useZugriffEntziehen } from '@/composables/useZugriffEntziehen'
import { formatDate } from '@codeanker/helpers'
import GliederungBearbeiten from './GliederungBearbeiten.vue'

const { setTitle } = useRouteTitle()
setTitle('Gliederung')

const route = useRoute()
const gliederungId = computed(() => route.params.gliederungId as string)
const { data: gliederung, error } = useQuery({
  meta: { seite: true },
  queryKey: ['gliederung', 'get', gliederungId],
  queryFn: () => apiClient.gliederung.verwaltungGet.query({ id: gliederungId.value }),
})

const anzahl = (n: number, einzahl: string, mehrzahl: string) => `${n} ${n === 1 ? einzahl : mehrzahl}`
const untertitel = computed(() => {
  if (!gliederung.value) return ''
  const { verantwortliche, ausschreibungen } = gliederung.value
  return [
    verantwortliche.length > 0 ? `${verantwortliche.length} Verantwortliche` : 'Niemand verantwortlich',
    anzahl(ausschreibungen.length, 'Ausschreibung', 'Ausschreibungen'),
  ].join(', ')
})
const stammdaten = computed(() => [
  { name: 'Name', wert: gliederung.value?.name ?? '' },
  { name: 'EDV-Nummer', wert: gliederung.value?.edv ?? '' },
  { name: 'Domain', wert: gliederung.value?.domain || 'Keine' },
])

const bearbeiten = ref(false)
const hinzufuegen = ref(false)
const zugriffeAendern = computed(() => darf('einstellungen.bearbeiten', { gliederungId: gliederungId.value }))
const { mutate: entziehen, isPending } = useZugriffEntziehen()
</script>

<template>
  <Hinweis
    v-if="error"
    art="warnung"
  >
    <b class="block font-semibold">Diese Gliederung gibt es nicht</b>
    Sie wurde gelöscht oder du hast keinen Zugriff darauf.
  </Hinweis>

  <template v-else-if="gliederung">
    <PageHeader
      :title="gliederung.name"
      :description="untertitel"
    >
      <Button
        v-if="darfPlattform('stammdaten.bearbeiten')"
        class="flex items-center"
        @click="bearbeiten = true"
      >
        <PencilSquareIcon class="size-5" />
        <span>Bearbeiten</span>
      </Button>
    </PageHeader>

    <div class="grid grid-cols-1 items-start gap-5 xl:grid-cols-detail">
      <div class="flex min-w-0 flex-col gap-5">
        <Card title="Ausschreibungen">
          <KartenTabelle
            v-if="gliederung.ausschreibungen.length > 0"
            :spalten="[
              { name: 'Veranstaltung', breite: '42%' },
              { name: 'Belegung', breite: '34%' },
              { name: 'Meldeschluss' },
            ]"
          >
            <tr
              v-for="ausschreibung in gliederung.ausschreibungen"
              :key="ausschreibung.id"
            >
              <td>
                <RouterLink
                  :to="{ name: 'UnterveranstaltungDetail', params: { unterveranstaltungId: ausschreibung.id } }"
                  class="hover:underline"
                  >{{ ausschreibung.veranstaltung.name }}</RouterLink
                >
                <Badge
                  v-if="ausschreibung.type === 'CREW'"
                  class="ml-2"
                  color="warning"
                  text="CREW"
                />
              </td>
              <td>
                <BelegungsBalken
                  :belegt="ausschreibung.bestaetigt"
                  :plaetze="ausschreibung.maxTeilnehmende"
                />
              </td>
              <td>{{ formatDate(ausschreibung.meldeschluss) }}</td>
            </tr>
          </KartenTabelle>
          <p
            v-else
            class="mb-0 text-gray-600 dark:text-gray-400"
          >
            Noch keine Ausschreibungen.
          </p>
        </Card>

        <Card title="Verantwortliche">
          <template #aside>
            <Button
              v-if="zugriffeAendern"
              color="outline"
              klein
                class="flex items-center"
              @click="hinzufuegen = true"
            >
              <PlusIcon class="size-5" />
              <span>Hinzufügen</span>
            </Button>
          </template>
          <KartenTabelle
            v-if="gliederung.verantwortliche.length > 0"
            :spalten="[
              { name: 'Person', breite: '44%' },
              { name: 'Seit', breite: '18%' },
              { name: 'Bestätigt', breite: '22%' },
              { name: 'Aktion', versteckt: true },
            ]"
          >
            <tr
              v-for="{ id, account, createdAt, confirmedByGliederung } in gliederung.verantwortliche"
              :key="id"
            >
              <td>
                <component
                  :is="istSystemAdmin() ? 'RouterLink' : 'span'"
                  :to="{ name: 'Verwaltung Accountdetails', params: { accountId: account.id } }"
                  class="flex items-center gap-3"
                >
                  <UserLogo
                    :name="`${account.person.firstname} ${account.person.lastname}`"
                    :photo-id="account.person.photoId"
                    css-classes="size-9 shrink-0"
                  />
                  <span class="min-w-0">
                    <span class="block font-medium">{{ account.person.firstname }} {{ account.person.lastname }}</span>
                    <span class="block break-all text-sm text-gray-600 dark:text-gray-400">{{ account.email }}</span>
                  </span>
                </component>
              </td>
              <td>{{ formatDate(createdAt) }}</td>
              <td>
                <Badge
                  :color="confirmedByGliederung ? 'secondary' : 'warning'"
                  :text="confirmedByGliederung ? 'Bestätigt' : 'Angefragt'"
                />
              </td>
              <td>
                <ConfirmDialog
                  v-if="zugriffeAendern"
                  title="Zugriff entziehen?"
                  :description="`${account.person.firstname} ${account.person.lastname} kann ${gliederung.name} danach nicht mehr verwalten und bekommt eine E-Mail.`"
                  action="Entziehen"
                  @confirm="entziehen(id)"
                >
                  <button
                    type="button"
                    class="font-medium text-primary-700 underline dark:text-primary-400"
                    :disabled="isPending"
                    :aria-label="`${account.person.firstname} ${account.person.lastname} den Zugriff entziehen`"
                  >
                    Entziehen
                  </button>
                </ConfirmDialog>
              </td>
            </tr>
          </KartenTabelle>
          <p
            v-else
            class="mb-0 text-gray-600 dark:text-gray-400"
          >
            Bisher verwaltet niemand diese Gliederung.
          </p>
        </Card>
      </div>

      <div class="flex min-w-0 flex-col gap-5">
        <Card
          title="Stammdaten"
          edit-label="Stammdaten bearbeiten"
          @edit="bearbeiten = true"
        >
          <DatenListe :daten="stammdaten" />
        </Card>
        <Card
          title="Logo auf der Marketingseite"
          description="Entsteht aus dem Namen der Gliederung."
        >
          <GliederungLogo :name="gliederung.name" />
        </Card>
      </div>
    </div>

    <GliederungBearbeiten
      v-if="bearbeiten"
      :gliederung="gliederung"
      @close="bearbeiten = false"
      @saved="bearbeiten = false"
    />
    <RolleVergeben
      v-if="hinzufuegen"
      title="Person hinzufügen"
      :gliederung="gliederung"
      @close="hinzufuegen = false"
    />
  </template>
</template>
