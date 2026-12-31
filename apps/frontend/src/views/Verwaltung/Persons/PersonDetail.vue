<script setup lang="ts">
import {
  EnvelopeIcon,
  MapPinIcon,
  PaperAirplaneIcon,
  PencilSquareIcon,
  PhoneIcon,
  PlusIcon,
  UsersIcon,
} from '@heroicons/vue/24/outline'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { toast } from 'vue-sonner'

import { apiClient } from '@/api'
import Hinweis from '@/components/UIComponents/Hinweis.vue'
import AvatarEditModal from '@/components/UIComponents/AvatarEditModal.vue'
import Badge from '@/components/UIComponents/Badge.vue'
import Button from '@/components/UIComponents/Button.vue'
import Card from '@/components/UIComponents/Card.vue'
import DatenListe from '@/components/UIComponents/DatenListe.vue'
import KartenTabelle from '@/components/UIComponents/KartenTabelle.vue'
import PageHeader from '@/components/UIComponents/PageHeader.vue'
import VerdeckteAngaben from '@/components/UIComponents/VerdeckteAngaben.vue'
import PersonFoto from '@/components/UIComponents/PersonFoto.vue'
import { anmeldungRoute, type AnmeldungScope } from '@/composables/useAnmeldung'
import { darf, darfIrgendwo, istSystemAdmin, verwaltetVeranstaltung } from '@/composables/useRechte'
import { useRouteTitle } from '@/composables/useRouteTitle'
import { formatAge } from '@/helpers/formatAge'
import { getAnmeldungStatusColor } from '@/helpers/getAnmeldungStatusColors'
import {
  AnmeldungStatusMapping,
  EssgewohnheitMapping,
  GenderMapping,
  NahrungsmittelIntoleranzMapping,
  type RouterOutput,
} from '@codeanker/api'
import { dayjs } from '@codeanker/helpers'
import PersonAnmelden from './PersonAnmelden.vue'
import PersonBearbeiten, { type Bereich } from './PersonBearbeiten.vue'
import PersonZusammenfuehren from './PersonZusammenfuehren.vue'

const { setTitle } = useRouteTitle()
setTitle('Person')

const route = useRoute()
const router = useRouter()
const queryClient = useQueryClient()
const personId = computed(() => route.params.personId as string)

const { data: person, error } = useQuery({
  meta: { seite: true },
  queryKey: ['person', 'get', personId],
  queryFn: () => apiClient.person.get.query({ id: personId.value }),
})
const { data: bezug } = useQuery({
  queryKey: ['person', 'bezug', personId],
  queryFn: () => apiClient.person.bezug.query({ id: personId.value }),
})
const refresh = () => queryClient.invalidateQueries({ queryKey: ['person'] })

const name = computed(() => `${person.value?.firstname} ${person.value?.lastname}`)
const untertitel = computed(() =>
  [person.value?.birthday ? formatAge(person.value.birthday) : undefined, person.value?.gliederung?.name]
    .filter(Boolean)
    .join(', ')
)

const verpflegung = computed(() => {
  if (!person.value) return []
  const { essgewohnheit, nahrungsmittelIntoleranzen, weitereIntoleranzen } = person.value
  return [
    { name: 'Essgewohnheit', wert: essgewohnheit ? EssgewohnheitMapping[essgewohnheit].human : 'Nicht angegeben' },
    ...(person.value.sichtbar.gesundheit
      ? [
          {
            name: 'Unverträglichkeiten',
            wert: nahrungsmittelIntoleranzen.map((i) => NahrungsmittelIntoleranzMapping[i].human).join(', ') || 'Keine',
          },
          { name: 'Weitere', wert: weitereIntoleranzen.join(', ') || 'Keine' },
        ]
      : [{ name: 'Unverträglichkeiten', wert: 'Mit deiner Rolle nicht sichtbar' }]),
  ]
})
const stammdaten = computed(() => [
  {
    name: 'Geburtstag',
    wert: person.value?.birthday ? dayjs(person.value.birthday).format('DD.MM.YYYY') : 'Nicht angegeben',
  },
  { name: 'Geschlecht', wert: person.value?.gender ? GenderMapping[person.value.gender].human : 'Nicht angegeben' },
  { name: 'Gliederung', wert: person.value?.gliederung?.name ?? 'Keine' },
])

type Anmeldung = RouterOutput['person']['bezug']['anmeldungen'][number]
function zurAnmeldung({ id, unterveranstaltung }: Anmeldung) {
  const ort = { veranstaltungId: unterveranstaltung.veranstaltung.id, gliederungId: unterveranstaltung.gliederung.id }
  let scope: AnmeldungScope = { type: 'own' }
  if (darf('anmeldungen.ansehen', ort)) {
    scope = verwaltetVeranstaltung(ort.veranstaltungId)
      ? { type: 'veranstaltung', veranstaltungId: ort.veranstaltungId }
      : { type: 'unterveranstaltung', unterveranstaltungId: unterveranstaltung.id }
  }
  return anmeldungRoute(scope, id)
}

const bereich = ref<Bereich>()
const anmeldenOffen = ref(false)
const zusammenfuehrenOffen = ref(false)
const fotoModal = ref<InstanceType<typeof AvatarEditModal>>()

// Erinnert wird je Anmeldung, der Link in der E-Mail führt dorthin
const offeneAnmeldung = computed(() =>
  bezug.value?.anmeldungen.find(({ status }) => status === 'OFFEN' || status === 'BESTAETIGT')
)
const { mutate: erinnern, isPending: erinnertGerade } = useMutation({
  mutationFn: (anmeldungId: string) => apiClient.anmeldung.fotoErinnerung.mutate({ anmeldungId }),
  onSuccess: ({ verschickt }) =>
    verschickt > 0
      ? toast.success(`Erinnerung an ${person.value?.email} verschickt`)
      : toast.info('In den letzten 24 Stunden wurde schon erinnert.'),
  onError: () => toast.error('Die Erinnerung konnte nicht verschickt werden.'),
})

async function zusammengefuehrt(bleibtId: string) {
  zusammenfuehrenOffen.value = false
  if (bleibtId !== personId.value) await router.replace({ name: 'Verwaltung Persondetails', params: { personId: bleibtId } })
  await refresh()
}
</script>

<template>
  <Hinweis
    v-if="error"
    art="warnung"
  >
    <b class="block font-semibold">Diese Person gibt es nicht</b>
    Sie wurde gelöscht oder du hast keinen Zugriff darauf.
  </Hinweis>

  <template v-else-if="person">
    <PageHeader
      :title="name"
      :description="untertitel"
    >
      <Button
        v-if="istSystemAdmin()"
        color="secondary"
        class="flex items-center"
        @click="zusammenfuehrenOffen = true"
      >
        <UsersIcon class="size-5" />
        <span>Zusammenführen</span>
      </Button>
      <Button
        v-if="person.darfBearbeiten"
        class="flex items-center"
        @click="bereich = 'alles'"
      >
        <PencilSquareIcon class="size-5" />
        <span>Bearbeiten</span>
      </Button>
    </PageHeader>

    <div class="grid grid-cols-1 items-start gap-5 xl:grid-cols-detail">
      <div class="flex min-w-0 flex-col gap-5">
        <Card title="Anmeldungen">
          <template #aside>
            <Button
              v-if="darfIrgendwo('anmeldungen.bearbeiten')"
              color="outline"
              klein
                class="flex items-center"
              @click="anmeldenOffen = true"
            >
              <PlusIcon class="size-5" />
              <span>Anmelden</span>
            </Button>
          </template>
          <KartenTabelle
            v-if="bezug && bezug.anmeldungen.length > 0"
            :spalten="[
              { name: 'Veranstaltung', breite: '40%' },
              { name: 'Gliederung', breite: '28%' },
              { name: 'Zeitraum', breite: '18%' },
              { name: 'Status', breite: '14%' },
            ]"
          >
            <tr
              v-for="anmeldung in bezug.anmeldungen"
              :key="anmeldung.id"
            >
              <td>
                <RouterLink
                  :to="zurAnmeldung(anmeldung)"
                  class="underline"
                  >{{ anmeldung.unterveranstaltung.veranstaltung.name }}</RouterLink
                >
              </td>
              <td>{{ anmeldung.unterveranstaltung.gliederung.name }}</td>
              <td class="whitespace-nowrap">
                {{ dayjs(anmeldung.unterveranstaltung.veranstaltung.beginn).format('MMMM YYYY') }}
              </td>
              <td>
                <Badge
                  :color="getAnmeldungStatusColor(anmeldung.status)"
                  :text="AnmeldungStatusMapping[anmeldung.status].human"
                />
              </td>
            </tr>
          </KartenTabelle>
          <p
            v-else-if="bezug"
            class="mb-0 text-gray-600 dark:text-gray-400"
          >
            Noch keine Anmeldungen.
          </p>
        </Card>

        <Card
          title="Verpflegung"
          :edit-label="person.darfBearbeiten ? 'Verpflegung bearbeiten' : undefined"
          @edit="bereich = 'verpflegung'"
        >
          <DatenListe :daten="verpflegung" />
        </Card>

        <Card
          title="Notfallkontakte"
          :edit-label="person.darfBearbeiten && person.sichtbar.gesundheit ? 'Notfallkontakte bearbeiten' : undefined"
          @edit="bereich = 'notfall'"
        >
          <VerdeckteAngaben v-if="!person.sichtbar.gesundheit" />
          <KartenTabelle
            v-else-if="person.notfallkontakte.length > 0"
            :spalten="[{ name: 'Name', breite: '38%' }, { name: 'Telefon', breite: '32%' }, { name: 'Sorgeberechtigt' }]"
          >
            <tr
              v-for="(kontakt, index) in person.notfallkontakte"
              :key="index"
            >
              <td>{{ kontakt.firstname }} {{ kontakt.lastname }}</td>
              <td>
                <a :href="`tel:${kontakt.telefon.replaceAll(' ', '')}`">{{ kontakt.telefon }}</a>
              </td>
              <td>
                <Badge
                  :color="kontakt.istErziehungsberechtigt ? 'secondary' : 'muted'"
                  :text="kontakt.istErziehungsberechtigt ? 'Ja' : 'Nein'"
                />
              </td>
            </tr>
          </KartenTabelle>
          <p
            v-else
            class="mb-0 text-gray-600 dark:text-gray-400"
          >
            Niemand hinterlegt.
          </p>
        </Card>
      </div>

      <div class="flex min-w-0 flex-col gap-5">
        <Card title="Foto">
          <template #aside>
            <Badge
              v-if="!person.photoId"
              color="danger"
              text="Fehlt"
            />
          </template>
          <div class="flex items-center gap-4">
            <PersonFoto
              :person-id="person.id"
              :photo-id="person.photoId"
              :name="name"
            />
            <div class="min-w-0">
              <p
                v-if="!person.photoId"
                class="mb-2"
              >
                Noch kein Foto hochgeladen.
              </p>
              <button
                v-if="person.darfBearbeiten"
                type="button"
                class="font-medium text-primary-700 underline dark:text-primary-400"
                @click="fotoModal?.open()"
              >
                {{ person.photoId ? 'Foto ändern' : 'Foto hochladen' }}
              </button>
            </div>
          </div>
          <Button
            v-if="darfIrgendwo('anmeldungen.bearbeiten') && !person.photoId && offeneAnmeldung"
            color="outline"
            class="mt-4 flex items-center"
            full
            :disabled="erinnertGerade"
            @click="erinnern(offeneAnmeldung.id)"
          >
            <PaperAirplaneIcon class="size-5" />
            <span>Erinnerung senden</span>
          </Button>
        </Card>

        <Card
          title="Stammdaten"
          :edit-label="person.darfBearbeiten ? 'Stammdaten bearbeiten' : undefined"
          @edit="bereich = 'stammdaten'"
        >
          <DatenListe :daten="stammdaten" />
          <ul class="mt-4 flex flex-col gap-2.5">
            <li
              v-if="person.address"
              class="flex gap-3"
            >
              <MapPinIcon class="size-5 shrink-0" />
              <span>
                {{ person.address.street }} {{ person.address.streetNumber }}<br />
                {{ person.address.zip }} {{ person.address.city }}
              </span>
            </li>
            <li v-if="!person.sichtbar.kontakt"><VerdeckteAngaben /></li>
            <li
              v-else
              class="flex gap-3"
            >
              <EnvelopeIcon class="size-5 shrink-0" />
              <a
                :href="`mailto:${person.email}`"
                class="min-w-0 break-all text-primary-700 underline dark:text-primary-400"
                >{{ person.email }}</a
              >
            </li>
            <li
              v-if="person.telefon"
              class="flex gap-3"
            >
              <PhoneIcon class="size-5 shrink-0" />
              <a :href="`tel:${person.telefon.replaceAll(' ', '')}`">{{ person.telefon }}</a>
            </li>
          </ul>
        </Card>

        <Card
          v-if="istSystemAdmin() && bezug"
          title="Konto"
        >
          <p
            v-if="bezug.eigenesKonto"
            class="mb-0"
          >
            Hat ein
            <RouterLink
              :to="{ name: 'Verwaltung Accountdetails', params: { accountId: bezug.eigenesKonto.id } }"
              class="text-primary-700 underline dark:text-primary-400"
              >eigenes Konto</RouterLink
            >.
          </p>
          <p
            v-else-if="bezug.verwaltetVon.length > 0"
            class="mb-0"
          >
            Wird über das Konto von
            <template
              v-for="(konto, index) in bezug.verwaltetVon"
              :key="konto.id"
              ><template v-if="index > 0"> und </template
              ><RouterLink
                :to="{ name: 'Verwaltung Accountdetails', params: { accountId: konto.id } }"
                class="text-primary-700 underline dark:text-primary-400"
                >{{ konto.person.firstname }} {{ konto.person.lastname }}</RouterLink
              ></template
            >
            verwaltet.
          </p>
          <p
            v-else
            class="mb-0 text-gray-600 dark:text-gray-400"
          >
            Kein Konto verknüpft.
          </p>
        </Card>
      </div>
    </div>

    <PersonBearbeiten
      v-if="bereich"
      :person="person"
      :bereich="bereich"
      @close="bereich = undefined"
      @saved="refresh"
    />
    <PersonAnmelden
      v-if="anmeldenOffen"
      :person-id="person.id"
      :name="name"
      :gliederung-id="person.gliederung?.id"
      @close="anmeldenOffen = false"
      @saved="refresh"
    />
    <PersonZusammenfuehren
      v-if="zusammenfuehrenOffen"
      :person-id="person.id"
      :name="name"
      @close="zusammenfuehrenOffen = false"
      @saved="zusammengefuehrt"
    />
    <AvatarEditModal
      ref="fotoModal"
      :person-id="person.id"
      :show-remove="!!person.photoId"
      @uploaded="refresh"
      @deleted="refresh"
    />
  </template>
</template>
