<script setup lang="ts">
import {
  ArrowDownTrayIcon,
  CameraIcon,
  DocumentTextIcon,
  MegaphoneIcon,
  PencilSquareIcon,
  PlusIcon,
  UsersIcon,
} from '@heroicons/vue/24/outline'
import { useQuery } from '@tanstack/vue-query'
import { computed } from 'vue'

import { apiClient } from '@/api'
import AufgabenKarte, { type Aufgabe } from '@/components/data/AufgabenKarte.vue'
import { essgewohnheitIcons } from '@/components/forms/person/essgewohnheitIcons'
import { kachel, kachelSchlicht } from '@/components/oeffentlich/gestaltung'
import Badge from '@/components/UIComponents/Badge.vue'
import Button from '@/components/UIComponents/Button.vue'
import Card from '@/components/UIComponents/Card.vue'
import CircularProgress from '@/components/UIComponents/CircularProgress.vue'
import CopyField from '@/components/UIComponents/CopyField.vue'
import KartenTabelle from '@/components/UIComponents/KartenTabelle.vue'
import Loading from '@/components/UIComponents/Loading.vue'
import PageHeader from '@/components/UIComponents/PageHeader.vue'
import SanitizedHtml from '@/components/UIComponents/SanitizedHtml.vue'
import UserLogo from '@/components/UIComponents/UserLogo.vue'
import { anmeldungRoute, type AnmeldungScope } from '@/composables/useAnmeldung'
import { useFotoErinnerung } from '@/composables/useFotoErinnerung'
import { useMarketing } from '@/composables/useMarketing'
import { useAusschreibung } from '@/composables/useAusschreibung'
import { useRouteTitle } from '@/composables/useRouteTitle'
import { belegungInProzent } from '@/helpers/belegung'
import { formatAge } from '@/helpers/formatAge'
import { formatZeitraum } from '@/helpers/formatZeitraum'
import { getAnmeldungStatusColor } from '@/helpers/getAnmeldungStatusColors'
import { mehrzahl } from '@/helpers/mehrzahl'
import { tageBis } from '@/helpers/tageBis'
import { AnmeldungStatusMapping, EssgewohnheitMapping } from '@codeanker/api'
import { dayjs } from '@codeanker/helpers'

const { setTitle } = useRouteTitle()
setTitle('Übersicht')

const { summary, darfHier } = useAusschreibung()
const { id, seite, ausschreibung, link } = useMarketing()
const bild = computed(() => {
  if (!seite.value) return undefined
  const { gestaltung, heroImages } = seite.value
  return gestaltung.seitenstil === 'GEZEICHNET' ? kachel(gestaltung) : (heroImages[0]?.url ?? kachelSchlicht)
})
const veranstaltungId = computed(() => ausschreibung.value?.veranstaltung.id)
const scope = computed<AnmeldungScope>(() => ({ type: 'unterveranstaltung', unterveranstaltungId: id.value }))

const { data: uebersicht } = useQuery({
  queryKey: ['veranstaltung', 'uebersicht', veranstaltungId],
  queryFn: () => apiClient.veranstaltung.uebersicht.query({ veranstaltungId: veranstaltungId.value! }),
  enabled: computed(() => !!veranstaltungId.value),
})
const { data: neueste } = useQuery({
  queryKey: ['anmeldung', 'list', 'neueste', scope],
  queryFn: () =>
    apiClient.anmeldung.list.query({
      filter: { scope: scope.value },
      orderBy: [{ id: 'createdAt', desc: true }],
      pagination: { pageIndex: 0, pageSize: 5 },
    }),
})

const beschreibung = computed(() => {
  if (!ausschreibung.value) return ''
  const { beginn, ende, ort } = ausschreibung.value.veranstaltung
  return [formatZeitraum(beginn, ende, false), ort?.name].filter(Boolean).join(', ')
})

const { mutate: erinnern, isPending: erinnert } = useFotoErinnerung()

const aufgaben = computed<Aufgabe[]>(() => {
  if (!uebersicht.value || !ausschreibung.value) return []
  const { plaetze } = uebersicht.value
  const { meldeschluss, veranstaltung, veroeffentlicht } = ausschreibung.value
  const params = { unterveranstaltungId: id.value }
  const liste: Aufgabe[] = []
  if (darfHier('ausschreibungen.bearbeiten') && !veroeffentlicht && tageBis(meldeschluss) >= 0) {
    liste.push({
      icon: MegaphoneIcon,
      title: 'Marketingseite veröffentlichen',
      text: 'Bis dahin geht die Anmeldung nur mit einem Anmeldelink',
      action: 'Öffnen',
      to: { name: 'Marketingseite bearbeiten', params: { ...params, abschnitt: 'kopfbereich' } },
    })
  }
  if (plaetze.offen > 0 && darfHier('anmeldungen.entscheiden')) {
    const tage = plaetze.aeltesteOffene ? -tageBis(plaetze.aeltesteOffene) : 0
    liste.push({
      icon: UsersIcon,
      title: `${mehrzahl(plaetze.offen, 'Anmeldung', 'Anmeldungen')} prüfen`,
      text: tage < 1 ? 'Alle von heute' : `Die älteste wartet seit ${mehrzahl(tage, 'Tag', 'Tagen')}`,
      action: 'Prüfen',
      to: { name: 'Ausschreibung Anmeldungen', params, query: { status: ['OFFEN'] } },
    })
  }
  if (darfHier('anmeldungen.bearbeiten') && plaetze.fotosFehlen && tageBis(veranstaltung.ende) >= 0) {
    const tage = tageBis(meldeschluss)
    liste.push({
      icon: CameraIcon,
      title: plaetze.fotosFehlen === 1 ? '1 Foto fehlt' : `${plaetze.fotosFehlen} Fotos fehlen`,
      text:
        tage < 0
          ? 'Der Meldeschluss ist vorbei'
          : tage === 0
            ? 'Heute ist Meldeschluss'
            : `Bis zum Meldeschluss ${tage === 1 ? 'ist es 1 Tag' : `sind es ${tage} Tage`}`,
      action: 'Erinnern',
      onClick: () => erinnern(scope.value),
    })
  }
  if (darfHier('exporte.ansehen') && plaetze.bestaetigt > 0 && tageBis(veranstaltung.ende) >= 0) {
    liste.push({
      icon: DocumentTextIcon,
      title: 'Unterschriftenliste vorbereiten',
      text: `Für die Anreise am ${dayjs(veranstaltung.beginn).format('dddd, D. MMMM')}`,
      action: 'Öffnen',
      to: { name: 'Ausschreibung Exporte', params },
    })
  }
  return liste
})

const mitFoto = computed(() => uebersicht.value?.plaetze.fotosFehlen !== null)
const spalten = computed(() => [
  { name: 'Person', breite: '38%' },
  { name: 'Alter' },
  { name: 'Angemeldet' },
  ...(mitFoto.value ? [{ name: 'Foto' }] : []),
  { name: 'Status' },
])
</script>

<template>
  <Loading
    v-if="!ausschreibung || !uebersicht || !summary"
    color="primary"
  />
  <template v-else>
    <PageHeader
      :title="ausschreibung.veranstaltung.name"
      :description="beschreibung"
    >
      <Button
        v-if="darfHier('exporte.ansehen')"
        color="secondary"
        class="flex items-center"
        :to="{ name: 'Ausschreibung Exporte' }"
      >
        <ArrowDownTrayIcon class="size-5" />
        <span>Exportieren</span>
      </Button>
      <Button
        v-if="ausschreibung.veroeffentlicht && darfHier('anmeldungen.bearbeiten')"
        class="flex items-center"
        :to="{ name: 'Public Anmeldung', params: { unterveranstaltungId: id } }"
      >
        <PlusIcon class="size-5" />
        <span>Person anmelden</span>
      </Button>
    </PageHeader>

    <div class="grid grid-cols-1 items-start gap-5 xl:grid-cols-detail">
      <div class="flex min-w-0 flex-col gap-5">
        <AufgabenKarte
          :aufgaben="aufgaben"
          :laeuft="erinnert"
        />

        <Card title="Neue Anmeldungen">
          <template #aside>
            <RouterLink
              :to="{ name: 'Ausschreibung Anmeldungen' }"
              class="font-medium text-primary-700 underline dark:text-primary-400"
              >Alle anzeigen</RouterLink
            >
          </template>
          <KartenTabelle
            v-if="neueste && neueste.data.length > 0"
            :spalten="spalten"
          >
            <tr
              v-for="{ id: anmeldungId, person, createdAt, status } in neueste.data"
              :key="anmeldungId"
            >
              <td>
                <RouterLink
                  :to="anmeldungRoute(scope, anmeldungId)"
                  class="flex items-center gap-2.5 font-medium hover:underline"
                >
                  <UserLogo
                    :name="`${person.firstname} ${person.lastname}`"
                    :photo-id="mitFoto ? person.photoId : null"
                    css-classes="size-[30px] shrink-0"
                  />
                  {{ person.firstname }} {{ person.lastname }}
                </RouterLink>
              </td>
              <td class="whitespace-nowrap">{{ formatAge(person.birthday) }}</td>
              <td>{{ dayjs(createdAt).format('DD.MM.YYYY') }}</td>
              <td v-if="mitFoto">
                <Badge
                  :color="person.photoId ? 'muted' : 'danger'"
                  :text="person.photoId ? 'Vorhanden' : 'Fehlt'"
                />
              </td>
              <td>
                <Badge
                  :color="getAnmeldungStatusColor(status)"
                  :text="AnmeldungStatusMapping[status].human"
                />
              </td>
            </tr>
          </KartenTabelle>
          <p
            v-else
            class="mb-0 text-gray-600 dark:text-gray-400"
          >
            Noch hat sich niemand angemeldet.
          </p>
        </Card>

        <Card
          v-if="ausschreibung.veranstaltung.teilnahmeBedingungen"
          title="Hinweise vom Landesverband"
        >
          <SanitizedHtml
            class="prose max-w-none dark:prose-invert"
            :html="ausschreibung.veranstaltung.teilnahmeBedingungen"
          />
        </Card>
      </div>

      <div class="flex min-w-0 flex-col gap-5">
        <Card title="Belegung">
          <div class="flex items-center gap-5">
            <CircularProgress
              :size="112"
              :stroke-width="12"
              :progress="belegungInProzent(summary.anmeldungen.BESTAETIGT, ausschreibung.maxTeilnehmende)"
            />
            <p class="mb-0">
              <span class="block text-2xl font-semibold"
                >{{ summary.anmeldungen.BESTAETIGT }} / {{ ausschreibung.maxTeilnehmende }}</span
              >
              <span class="text-gray-600 dark:text-gray-400">Plätze belegt</span>
            </p>
          </div>
        </Card>

        <Card title="Marketingseite">
          <template #aside>
            <Badge
              :color="ausschreibung.veroeffentlicht ? 'secondary' : 'muted'"
              :text="ausschreibung.veroeffentlicht ? 'Veröffentlicht' : 'Entwurf'"
            />
          </template>
          <img
            v-if="bild"
            :src="bild"
            alt=""
            class="mb-3.5 aspect-[1.92] w-full rounded-xl object-cover"
          />
          <CopyField
            v-if="link"
            class="mb-3.5"
            label="Link zur Marketingseite"
            :url="link"
          />
          <Button
            v-if="darfHier('ausschreibungen.bearbeiten')"
            color="outline"
            class="flex w-fit items-center"
            aria-label="Marketingseite bearbeiten"
            :to="{ name: 'Marketingseite bearbeiten', params: { unterveranstaltungId: id, abschnitt: 'kopfbereich' } }"
          >
            <PencilSquareIcon class="size-5" />
            <span>Bearbeiten</span>
          </Button>
        </Card>

        <Card title="Verpflegung">
          <dl class="mb-0">
            <div
              v-for="{ art, anzahl } in uebersicht.verpflegung.essgewohnheiten"
              :key="art"
              class="grid grid-cols-2 items-center gap-3 rounded-lg px-3 py-2.5 odd:bg-gray-50 dark:odd:bg-gray-800"
            >
              <dt class="flex items-center gap-2 font-medium">
                <img
                  :src="essgewohnheitIcons[art]"
                  alt=""
                  class="size-[18px] dark:invert"
                />
                {{ EssgewohnheitMapping[art].human }}
              </dt>
              <dd class="mb-0">{{ anzahl }}</dd>
            </div>
          </dl>
        </Card>
      </div>
    </div>
  </template>
</template>
