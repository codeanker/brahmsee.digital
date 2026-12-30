<script setup lang="ts">
import { CameraIcon, KeyIcon, MegaphoneIcon, PencilSquareIcon, PlusIcon, UsersIcon } from '@heroicons/vue/24/outline'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { computed, type FunctionalComponent } from 'vue'
import { useRoute, type RouteLocationRaw } from 'vue-router'
import { toast } from 'vue-sonner'

import { apiClient } from '@/api'
import carrotIcon from '@/assets/images/icons/carrot-regular.svg'
import seedlingIcon from '@/assets/images/icons/seedling-regular.svg'
import steakIcon from '@/assets/images/icons/steak-regular.svg'
import BelegungsBalken from '@/components/UIComponents/BelegungsBalken.vue'
import Button from '@/components/UIComponents/Button.vue'
import Card from '@/components/UIComponents/Card.vue'
import Loading from '@/components/UIComponents/Loading.vue'
import PageHeader from '@/components/UIComponents/PageHeader.vue'
import UserLogo from '@/components/UIComponents/UserLogo.vue'
import { useAktiveVeranstaltung } from '@/composables/useAktiveVeranstaltung'
import { useRouteTitle } from '@/composables/useRouteTitle'
import { activityText } from '@/helpers/activityText'
import { formatZeitraum } from '@/helpers/formatZeitraum'
import { EssgewohnheitMapping, NahrungsmittelIntoleranzMapping } from '@codeanker/api'
import { dayjs } from '@codeanker/helpers'

const { setTitle } = useRouteTitle()
setTitle('Übersicht')

const route = useRoute()
const queryClient = useQueryClient()
const { veranstaltung } = useAktiveVeranstaltung()
const veranstaltungId = computed(() => route.params.veranstaltungId as string)

const { data: uebersicht } = useQuery({
  queryKey: ['veranstaltung', 'uebersicht', veranstaltungId],
  queryFn: () => apiClient.veranstaltung.uebersicht.query({ veranstaltungId: veranstaltungId.value }),
})

const beschreibung = computed(() => {
  if (!veranstaltung.value) return ''
  const { beginn, ende, ort } = veranstaltung.value
  return [formatZeitraum(beginn, ende), ort?.name].filter(Boolean).join(', ')
})

const tageBis = (date: Date) => dayjs(date).startOf('day').diff(dayjs().startOf('day'), 'day')
const mehrzahl = (anzahl: number, eins: string, viele: string) => `${anzahl} ${anzahl === 1 ? eins : viele}`

const kacheln = computed(() => {
  if (!veranstaltung.value || !uebersicht.value) return []
  const { plaetze, ausschreibungen } = uebersicht.value
  const { maxTeilnehmende, meldeschluss } = veranstaltung.value
  const tage = tageBis(meldeschluss)
  const mitOffenen = ausschreibungen.filter(({ offen }) => offen > 0).length
  return [
    {
      title: 'Bestätigt',
      value: String(plaetze.bestaetigt),
      text: `von ${maxTeilnehmende} Plätzen`,
      status: ['BESTAETIGT'],
    },
    {
      title: 'Offen',
      value: String(plaetze.offen),
      text: `aus ${mehrzahl(mitOffenen, 'Ausschreibung', 'Ausschreibungen')}`,
      status: ['OFFEN'],
    },
    { title: 'Fotos fehlen', value: String(plaetze.fotosFehlen), text: `von ${plaetze.aktiv} Anmeldungen`, foto: 'fehlt' },
    {
      title: 'Bis Meldeschluss',
      value: tage < 0 ? 'Vorbei' : tage === 0 ? 'Heute' : mehrzahl(tage, 'Tag', 'Tage'),
      text: dayjs(meldeschluss).format('dddd, D. MMMM'),
    },
  ].map(({ status, foto, ...kachel }) => ({
    ...kachel,
    to: status || foto ? anmeldungen({ status, foto }) : undefined,
  }))
})

/** Anmeldungen, die Liste ist schon passend gefiltert */
function anmeldungen(query: { status?: string[]; foto?: string }): RouteLocationRaw {
  return { name: 'Verwaltung Veranstaltung Anmeldungen', params: { veranstaltungId: veranstaltungId.value }, query }
}

type Aufgabe = {
  icon: FunctionalComponent
  title: string
  text: string
  action: string
  to?: RouteLocationRaw
  onClick?: () => void
}

const { mutate: erinnern, isPending: erinnert } = useMutation({
  mutationFn: () =>
    apiClient.anmeldung.fotoErinnerung.mutate({
      scope: { type: 'veranstaltung', veranstaltungId: veranstaltungId.value },
    }),
  onSuccess: ({ verschickt, ausgelassen }) =>
    verschickt > 0
      ? toast.success(`${mehrzahl(verschickt, 'Erinnerung', 'Erinnerungen')} verschickt`)
      : toast.info(`Alle ${ausgelassen} wurden in den letzten 24 Stunden schon erinnert.`),
  onError: () => toast.error('Die Erinnerungen konnten nicht verschickt werden.'),
  onSettled: () => queryClient.invalidateQueries({ queryKey: ['veranstaltung', 'uebersicht'] }),
})

const aufgaben = computed<Aufgabe[]>(() => {
  if (!uebersicht.value) return []
  const { plaetze, zugriffsanfragen, ausschreibungen } = uebersicht.value
  const liste: Aufgabe[] = []
  if (plaetze.offen > 0) {
    const tage = plaetze.aeltesteOffene ? -tageBis(plaetze.aeltesteOffene) : 0
    liste.push({
      icon: UsersIcon,
      title: `${mehrzahl(plaetze.offen, 'Anmeldung', 'Anmeldungen')} prüfen`,
      text: tage < 1 ? 'Alle von heute' : `Die älteste wartet seit ${mehrzahl(tage, 'Tag', 'Tagen')}`,
      action: 'Prüfen',
      to: anmeldungen({ status: ['OFFEN'] }),
    })
  }
  if (plaetze.fotosFehlen > 0) {
    const letzte = plaetze.letzteFotoErinnerung
    liste.push({
      icon: CameraIcon,
      title: plaetze.fotosFehlen === 1 ? '1 Foto fehlt' : `${plaetze.fotosFehlen} Fotos fehlen`,
      text: letzte ? `Letzte Erinnerung am ${dayjs(letzte).format('D. MMMM')}` : 'Noch keine Erinnerung verschickt',
      action: 'Erinnern',
      onClick: () => erinnern(),
    })
  }
  if (zugriffsanfragen.anzahl > 0) {
    const [erste, zweite, ...weitere] = zugriffsanfragen.gliederungen
    liste.push({
      icon: KeyIcon,
      title: mehrzahl(zugriffsanfragen.anzahl, 'Zugriffsanfrage', 'Zugriffsanfragen'),
      text: [erste, zweite].filter(Boolean).join(' und ') + (weitere.length > 0 ? ` und ${weitere.length} weitere` : ''),
      action: 'Ansehen',
      to: { name: 'Verwaltung Alle Zugriffsanfragen' },
    })
  }
  const ohneText = ausschreibungen.filter((a) => a.ohneText)
  if (ohneText.length > 0) {
    liste.push({
      icon: MegaphoneIcon,
      title:
        ohneText.length === 1
          ? `${ohneText[0]!.name} hat noch keinen Text`
          : `${ohneText.length} Ausschreibungen haben noch keinen Text`,
      text: 'Auf der Marketingseite steht nur ein Platzhalter',
      action: 'Öffnen',
      to:
        ohneText.length === 1
          ? { name: 'Ausschreibung Marketingseite', params: { unterveranstaltungId: ohneText[0]!.id } }
          : { name: 'Verwaltung Veranstaltung Ausschreibungen' },
    })
  }
  return liste
})

const essgewohnheitIcons = { OMNIVOR: steakIcon, VEGETARISCH: carrotIcon, VEGAN: seedlingIcon }

const anteil = (anzahl: number) => {
  const gesamt = uebersicht.value?.plaetze.bestaetigt ?? 0
  return gesamt === 0 ? 0 : (anzahl / gesamt) * 100
}

function wann(date: Date): string {
  const tage = -tageBis(date)
  if (tage === 0) return `Heute, ${dayjs(date).format('HH:mm')}`
  return tage === 1 ? `Gestern, ${dayjs(date).format('HH:mm')}` : dayjs(date).format('D. MMMM, HH:mm')
}
</script>

<template>
  <Loading
    v-if="!veranstaltung || !uebersicht"
    color="primary"
  />
  <template v-else>
    <PageHeader
      :title="veranstaltung.name"
      :description="beschreibung"
    >
      <Button
        color="secondary"
        class="flex items-center"
        :to="{ name: 'VerwaltungVeranstaltungEdit' }"
      >
        <PencilSquareIcon class="size-5" />
        <span>Bearbeiten</span>
      </Button>
      <Button
        class="flex items-center"
        :to="{ name: 'UnterveranstaltungCreate', params: { veranstaltungId: veranstaltung.id } }"
      >
        <PlusIcon class="size-5" />
        <span>Ausschreibung anlegen</span>
      </Button>
    </PageHeader>

    <div class="mb-5 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <component
        :is="kachel.to ? 'RouterLink' : 'div'"
        v-for="kachel in kacheln"
        :key="kachel.title"
        :to="kachel.to"
        class="card transition"
        :class="{ 'hover:border-primary-700': kachel.to }"
      >
        <span class="text-gray-500 dark:text-gray-400">{{ kachel.title }}</span>
        <span class="my-1 block text-3xl font-bold tracking-tight">{{ kachel.value }}</span>
        <span class="text-gray-500 dark:text-gray-400">{{ kachel.text }}</span>
      </component>
    </div>

    <div class="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_300px]">
      <div class="flex min-w-0 flex-col gap-5">
        <Card title="Zu erledigen">
          <ul v-if="aufgaben.length > 0">
            <li
              v-for="aufgabe in aufgaben"
              :key="aufgabe.title"
              class="flex items-center gap-3.5 border-t border-gray-200 py-3 last:pb-0 dark:border-gray-700"
            >
              <component
                :is="aufgabe.icon"
                class="size-5 shrink-0 text-primary-700 dark:text-primary-400"
                aria-hidden="true"
              />
              <div class="min-w-0 grow">
                <p class="mb-0 font-semibold">{{ aufgabe.title }}</p>
                <p class="mb-0 text-gray-500 dark:text-gray-400">{{ aufgabe.text }}</p>
              </div>
              <Button
                color="outline"
                class="shrink-0"
                :to="aufgabe.to"
                :disabled="!aufgabe.to && erinnert"
                @click="aufgabe.onClick?.()"
                >{{ aufgabe.action }}</Button
              >
            </li>
          </ul>
          <p
            v-else
            class="mb-0 text-gray-500 dark:text-gray-400"
          >
            Alles erledigt.
          </p>
        </Card>

        <Card title="Ausschreibungen">
          <template #aside>
            <RouterLink
              v-if="uebersicht.ausschreibungen.length > 0"
              :to="{ name: 'Verwaltung Veranstaltung Ausschreibungen' }"
              class="font-medium text-primary-700 underline dark:text-primary-400"
              >{{ uebersicht.ausschreibungen.length > 6 ? `Alle ${uebersicht.ausschreibungen.length} anzeigen` : 'Zur Liste' }}</RouterLink
            >
          </template>
          <div
            v-if="uebersicht.ausschreibungen.length > 0"
            class="overflow-x-auto"
          >
            <table class="w-full">
              <thead>
                <tr class="border-b-2 border-gray-300 text-left dark:border-gray-700">
                  <th class="px-2.5 py-2.5 font-semibold">Ausschreibung</th>
                  <th class="px-2.5 py-2.5 font-semibold">Belegung</th>
                  <th class="px-2.5 py-2.5 font-semibold">Bestätigt</th>
                  <th class="px-2.5 py-2.5 font-semibold">Offen</th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="ausschreibung in uebersicht.ausschreibungen.slice(0, 6)"
                  :key="ausschreibung.id"
                  class="even:bg-slate-50 dark:even:bg-slate-800"
                >
                  <td class="px-2.5 py-3">
                    <RouterLink
                      :to="{ name: 'UnterveranstaltungDetail', params: { unterveranstaltungId: ausschreibung.id } }"
                      class="hover:underline"
                      >{{ ausschreibung.type === 'CREW' ? 'CREW' : ausschreibung.name }}</RouterLink
                    >
                  </td>
                  <td class="w-1/3 px-2.5 py-3">
                    <BelegungsBalken
                      :belegt="ausschreibung.bestaetigt"
                      :plaetze="ausschreibung.maxTeilnehmende"
                      ohne-text
                    />
                  </td>
                  <td class="whitespace-nowrap px-2.5 py-3">
                    {{ ausschreibung.bestaetigt }} von {{ ausschreibung.maxTeilnehmende }}
                  </td>
                  <td class="px-2.5 py-3">{{ ausschreibung.offen }}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p
            v-else
            class="mb-0 text-gray-500 dark:text-gray-400"
          >
            Noch keine Ausschreibung angelegt.
          </p>
        </Card>
      </div>

      <div class="flex min-w-0 flex-col gap-5">
        <Card
          title="Verpflegung"
          :description="`${uebersicht.plaetze.bestaetigt} bestätigte Personen`"
        >
          <ul class="flex flex-col gap-3">
            <li
              v-for="{ art, anzahl } in uebersicht.verpflegung.essgewohnheiten"
              :key="art"
            >
              <span class="flex justify-between">
                <span class="flex items-center gap-2">
                  <img
                    :src="essgewohnheitIcons[art]"
                    alt=""
                    class="size-[18px] dark:invert"
                  />
                  {{ EssgewohnheitMapping[art].human }}
                </span>
                <b class="font-semibold">{{ anzahl }}</b>
              </span>
              <span
                class="mt-1 block h-2 rounded-full bg-gray-200 dark:bg-gray-700"
                aria-hidden="true"
              >
                <span
                  class="block h-full rounded-full bg-primary-600"
                  :style="{ width: `${anteil(anzahl)}%` }"
                />
              </span>
            </li>
          </ul>
          <dl class="mb-0 mt-4 grid grid-cols-2 gap-3 border-t border-gray-200 pt-4 dark:border-gray-700">
            <div
              v-for="{ art, anzahl } in uebersicht.verpflegung.intoleranzen"
              :key="art"
            >
              <dt class="text-sm text-gray-500 dark:text-gray-400">
                ohne {{ NahrungsmittelIntoleranzMapping[art].human }}
              </dt>
              <dd class="mb-0 font-semibold">{{ anzahl }}</dd>
            </div>
          </dl>
        </Card>

        <Card title="Zuletzt">
          <ul
            v-if="uebersicht.zuletzt.length > 0"
            class="flex flex-col gap-4"
          >
            <li
              v-for="eintrag in uebersicht.zuletzt"
              :key="eintrag.id"
              class="flex gap-3"
            >
              <UserLogo
                :name="eintrag.person ? `${eintrag.person.firstname} ${eintrag.person.lastname}` : 'System'"
                :photo-id="eintrag.person?.photoId"
                css-classes="size-8 shrink-0"
              />
              <div class="min-w-0">
                <p class="mb-0 break-words">
                  {{ eintrag.person ? `${eintrag.person.firstname} ${eintrag.person.lastname}` : 'System' }}:
                  {{ activityText(eintrag.description)
                  }}<template v-if="eintrag.subjectName"> ({{ eintrag.subjectName }})</template>
                </p>
                <p class="mb-0 text-sm text-gray-500 dark:text-gray-400">{{ wann(eintrag.createdAt) }}</p>
              </div>
            </li>
          </ul>
          <p
            v-else
            class="mb-0 text-gray-500 dark:text-gray-400"
          >
            Noch nichts passiert.
          </p>
        </Card>
      </div>
    </div>
  </template>
</template>
