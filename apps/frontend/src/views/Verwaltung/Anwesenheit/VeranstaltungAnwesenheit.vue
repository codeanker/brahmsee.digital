<script setup lang="ts">
import { ArrowDownTrayIcon, CheckIcon, MagnifyingGlassIcon, PhoneIcon, PrinterIcon } from '@heroicons/vue/24/outline'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { useMediaQuery } from '@vueuse/core'
import { computed, ref } from 'vue'
import { toast } from 'vue-sonner'

import { apiClient } from '@/api'
import { getJwt } from '@/helpers/session'
import Badge from '@/components/UIComponents/Badge.vue'
import Button from '@/components/UIComponents/Button.vue'
import ConfirmDialog from '@/components/UIComponents/ConfirmDialog.vue'
import PageHeader from '@/components/UIComponents/PageHeader.vue'
import UserLogo from '@/components/UIComponents/UserLogo.vue'
import { useAktiveVeranstaltung } from '@/composables/useAktiveVeranstaltung'
import { loggedInAccount } from '@/composables/useAuthentication'
import { useRouteTitle } from '@/composables/useRouteTitle'
import { errorMessage } from '@/composables/useVeranstaltungPatch'
import { formatAge } from '@/helpers/formatAge'
import { dayjs } from '@codeanker/helpers'
import AbhakKnopf from './AbhakKnopf.vue'
import AnkunftSheet from './AnkunftSheet.vue'
import { daSeitText, gruppieren, uhrzeit, vollerName, type Person, type Stand } from './anwesenheit'

const { setTitle } = useRouteTitle()
setTitle('Anwesenheit')

const queryClient = useQueryClient()
const { veranstaltung, veranstaltungId, darfHier } = useAktiveVeranstaltung()
const abhakbar = computed(() => darfHier('anwesenheit.bearbeiten'))

// Die Tabelle braucht Platz, auf dem Tablet und Smartphone gibt es stattdessen große Zeilen zum Antippen
const alsTabelle = useMediaQuery('(min-width: 1280px)')
const mitGruppen = useMediaQuery('(min-width: 768px)')

// Vor Ort haken mehrere Personen gleichzeitig ab
const queryKey = computed(() => ['anwesenheit', veranstaltungId.value])
const { data, isPending, isError } = useQuery({
  queryKey,
  queryFn: () => apiClient.anwesenheit.list.query({ veranstaltungId: veranstaltungId.value! }),
  enabled: computed(() => !!veranstaltungId.value),
  refetchInterval: 15_000,
})
const personen = computed(() => data.value ?? [])

/** Heute, davor und danach der erste und letzte Tag der Veranstaltung */
const tag = computed(() => {
  const heute = dayjs()
  if (!veranstaltung.value) return heute
  const { beginn, ende } = veranstaltung.value
  if (heute.isBefore(beginn, 'day')) return dayjs(beginn)
  return heute.isAfter(ende, 'day') ? dayjs(ende) : heute
})

const stand = ref<Stand>('alle')
const suche = ref('')
const passt = (person: Person) => stand.value === 'alle' || (stand.value === 'da') === (person.daSeit !== null)

const anzahl = computed(() => {
  const da = personen.value.filter(({ daSeit }) => daSeit !== null).length
  return { alle: personen.value.length, da, fehlt: personen.value.length - da }
})
const anteil = (da: number, alle: number) => `${alle === 0 ? 0 : (da / alle) * 100}%`

const filter = computed<{ id: Stand; text: string }[]>(() => {
  const alle = { id: 'alle', text: `Alle ${anzahl.value.alle}` } as const
  const rest = [
    { id: 'fehlt', text: `Fehlt noch ${anzahl.value.fehlt}` },
    { id: 'da', text: `Da ${anzahl.value.da}` },
  ] as const
  return mitGruppen.value ? [alle, ...rest] : [...rest, alle]
})

const gruppen = computed(() => gruppieren(personen.value))
const gewaehlt = ref<string>()
const gruppe = computed(() => gruppen.value.find(({ id }) => id === gewaehlt.value) ?? gruppen.value[0])

const suchtext = computed(() => suche.value.trim().toLocaleLowerCase('de'))
const gefiltert = computed(() =>
  gruppen.value
    .map((g) => ({
      ...g,
      personen: g.personen.filter((p) => passt(p) && vollerName(p).toLocaleLowerCase('de').includes(suchtext.value)),
    }))
    .filter((g) => g.personen.length > 0)
)
// Die Suche geht über alle Gliederungen, damit am Eingang niemand erst die richtige heraussuchen muss
const sichtbar = computed(() =>
  mitGruppen.value && suchtext.value === ''
    ? gefiltert.value.filter(({ id }) => id === gruppe.value?.id)
    : gefiltert.value
)
const mitUeberschrift = computed(() => !mitGruppen.value || suchtext.value !== '')

const { mutate: abhaken } = useMutation({
  mutationFn: (input: { anmeldungIds: string[]; da: boolean }) => apiClient.anwesenheit.abhaken.mutate(input),
  // Der Haken erscheint sofort, auch wenn das Netz auf dem Zeltplatz langsam ist
  onMutate: async ({ anmeldungIds, da }) => {
    const key = queryKey.value
    await queryClient.cancelQueries({ queryKey: key })
    const vorher = queryClient.getQueryData<Person[]>(key)
    const { firstname, lastname } = loggedInAccount.value?.person ?? {}
    queryClient.setQueryData<Person[]>(key, (liste) =>
      liste?.map((person) =>
        anmeldungIds.includes(person.id) && (person.daSeit !== null) !== da
          ? { ...person, daSeit: da ? new Date() : null, abgehaktVon: da ? `${firstname} ${lastname}` : null }
          : person
      )
    )
    return { key, vorher }
  },
  onError: (error, _, context) => {
    if (context) queryClient.setQueryData(context.key, context.vorher)
    toast.error(errorMessage(error, 'Der Haken konnte nicht gespeichert werden.'))
  },
  onSettled: () => queryClient.invalidateQueries({ queryKey: ['anwesenheit'] }),
})
const umschalten = ({ id, daSeit }: Person) => abhaken({ anmeldungIds: [id], da: daSeit === null })

const fehlendeSichtbar = computed(() =>
  sichtbar.value.flatMap((g) => g.personen.filter(({ daSeit }) => daSeit === null).map(({ id }) => id))
)

const ankunftOffen = ref(false)
const ankunftId = ref<string>()
const ankunft = computed(() => personen.value.find(({ id }) => id === ankunftId.value))
function ankunftOeffnen({ id }: Person) {
  ankunftId.value = id
  ankunftOffen.value = true
}
const { mutate: ankuendigen, isPending: speichert } = useMutation({
  mutationFn: (kommtGegen: string | null) =>
    apiClient.anwesenheit.erwartet.mutate({ anmeldungId: ankunftId.value!, kommtGegen }),
  onSuccess: async () => {
    await queryClient.invalidateQueries({ queryKey: ['anwesenheit'] })
    ankunftOffen.value = false
    toast.success('Ankunft gespeichert')
  },
  onError: (error) => toast.error(errorMessage(error, 'Die Ankunft konnte nicht gespeichert werden.')),
})

const alter = ({ person }: Person) => formatAge(person.birthday, veranstaltung.value?.beginn)
const telefon = ({ person }: Person) => person.notfallkontakte[0]?.telefon
const telLink = (nummer: string) => `tel:${nummer.replaceAll(' ', '')}`

const exportLink = computed(() => {
  const params = new URLSearchParams({
    jwt: getJwt() ?? '',
    veranstaltungId: veranstaltungId.value ?? '',
    status: 'BESTAETIGT',
  })
  return `/api/export/sheet/fehlende?${params.toString()}`
})
const beschreibung = computed(() => {
  const datum = tag.value.format('dddd, D. MMMM')
  return alsTabelle.value
    ? `${datum}. Vor Ort hakst du am Tablet oder Smartphone ab, hier siehst du denselben Stand.`
    : datum
})
const drucken = () => window.print()
</script>

<template>
  <PageHeader
    title="Anwesenheit"
    :description="beschreibung"
    class="print:hidden"
  >
    <Button
      color="secondary"
      class="hidden items-center md:flex"
      @click="drucken"
    >
      <PrinterIcon class="size-5" />
      <span>Liste drucken</span>
    </Button>
    <a
      v-if="darfHier('exporte.adressen')"
      :href="exportLink"
      download
      class="hidden items-center space-x-2 rounded-lg bg-primary-200 px-4 py-[9px] text-base font-medium leading-5 text-primary-800 transition hover:bg-primary-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-700 focus-visible:ring-offset-2 md:flex"
    >
      <ArrowDownTrayIcon class="size-5" />
      <span>Fehlende exportieren</span>
    </a>
  </PageHeader>

  <p
    v-if="isError && !data"
    role="alert"
  >
    Die Anwesenheit konnte nicht geladen werden.
  </p>
  <p v-else-if="isPending">Anwesenheit wird geladen …</p>
  <p v-else-if="personen.length === 0">
    Noch keine bestätigten Anmeldungen. Sobald du Anmeldungen bestätigst, stehen die Personen hier zum Abhaken.
  </p>

  <div
    v-else
    class="flex flex-col gap-[18px] print:hidden"
  >
    <div class="flex flex-col-reverse gap-x-7 gap-y-4 md:flex-row md:items-center">
      <div
        class="-mr-5 flex grow gap-2 overflow-x-auto p-0.5 pr-5 md:mr-0 md:pr-0.5"
        role="group"
        aria-label="Nach Stand filtern"
      >
        <button
          v-for="{ id, text } in filter"
          :key="id"
          type="button"
          class="h-11 shrink-0 rounded-full border px-4 text-[15px] focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-700 xl:h-10"
          :class="
            stand === id
              ? 'border-primary-700 bg-primary-100 font-semibold text-primary-800 dark:bg-primary-950 dark:text-primary-200'
              : 'border-slate-200 font-medium hover:bg-gray-50 dark:border-gray-700 dark:hover:bg-gray-800'
          "
          :aria-pressed="stand === id"
          @click="stand = id"
        >
          {{ text }}
        </button>
      </div>
      <label
        v-if="!mitGruppen"
        class="flex h-12 items-center gap-2.5 rounded-lg bg-slate-100 px-3.5 text-slate-600 dark:bg-slate-800 dark:text-gray-400"
      >
        <MagnifyingGlassIcon class="size-5 shrink-0" />
        <input
          v-model="suche"
          type="search"
          aria-label="Name suchen"
          placeholder="Name suchen"
          class="min-w-0 grow border-0 bg-transparent p-0 text-base text-primary-950 focus:ring-0 dark:text-gray-200"
        />
      </label>
      <div class="md:w-[420px] md:shrink md:basis-[420px]">
        <div class="mb-[7px] flex justify-between text-[15px]">
          <b
            class="font-semibold"
            aria-live="polite"
            >{{ anzahl.da }} von {{ anzahl.alle }} da</b
          >
          <span class="text-slate-600 dark:text-gray-400">{{ anzahl.fehlt }} fehlen noch</span>
        </div>
        <div class="h-2.5 overflow-hidden rounded-full bg-slate-200 dark:bg-gray-700">
          <div
            class="h-full bg-primary-600"
            :style="{ width: anteil(anzahl.da, anzahl.alle) }"
          />
        </div>
      </div>
    </div>

    <div class="flex items-start gap-[22px]">
      <nav
        v-if="mitGruppen"
        class="flex w-60 shrink-0 flex-col gap-[3px] lg:w-[230px]"
        aria-label="Gliederungen"
      >
        <button
          v-for="{ id, name, da, personen: alle } in gruppen"
          :key="id"
          type="button"
          class="flex min-h-[60px] flex-col justify-center gap-[7px] rounded-[10px] px-3.5 py-1.5 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-700 xl:min-h-[52px]"
          :class="
            id === gruppe?.id && suchtext === ''
              ? 'bg-primary-100 dark:bg-primary-950'
              : 'hover:bg-gray-50 dark:hover:bg-gray-800'
          "
          :aria-current="id === gruppe?.id && suchtext === '' ? 'true' : undefined"
          @click="((gewaehlt = id), (suche = ''))"
        >
          <span class="flex justify-between gap-2">
            <span
              class="min-w-0"
              :class="id === gruppe?.id && suchtext === '' ? 'font-semibold' : 'font-medium'"
              >{{ name }}</span
            >
            <span class="shrink-0 tabular-nums text-slate-600 dark:text-gray-400">{{ da }} von {{ alle.length }}</span>
          </span>
          <span
            class="h-[5px] overflow-hidden rounded-full"
            :class="
              id === gruppe?.id && suchtext === '' ? 'bg-white dark:bg-gray-700' : 'bg-slate-200 dark:bg-gray-700'
            "
          >
            <span
              class="block h-full bg-primary-600"
              :style="{ width: anteil(da, alle.length) }"
            />
          </span>
        </button>
      </nav>

      <div
        class="flex min-w-0 grow flex-col gap-3 xl:border-0 xl:pl-0"
        :class="{ 'border-l border-slate-200 pl-[22px] dark:border-gray-700': mitGruppen }"
      >
        <div
          v-if="mitGruppen"
          class="flex items-center gap-3"
        >
          <label
            class="flex h-[46px] grow items-center gap-2.5 rounded-lg bg-slate-100 px-3.5 text-slate-600 dark:bg-slate-800 dark:text-gray-400 xl:h-[42px]"
          >
            <MagnifyingGlassIcon class="size-5 shrink-0" />
            <input
              v-model="suche"
              type="search"
              aria-label="Name suchen"
              placeholder="Name suchen"
              class="min-w-0 grow border-0 bg-transparent p-0 text-[15.5px] text-primary-950 focus:ring-0 dark:text-gray-200"
            />
          </label>
          <ConfirmDialog
            :title="`${fehlendeSichtbar.length} ${fehlendeSichtbar.length === 1 ? 'Person' : 'Personen'} abhaken?`"
            :description="
              suchtext === ''
                ? `Alle, die bei ${gruppe?.name} noch fehlen, gelten dann als angekommen.`
                : 'Alle Treffer der Suche, die noch fehlen, gelten dann als angekommen.'
            "
            action="Abhaken"
            color="primary"
            @confirm="abhaken({ anmeldungIds: fehlendeSichtbar, da: true })"
          >
            <Button
              color="secondary"
              class="flex h-[46px] items-center xl:h-[42px]"
              :disabled="!abhakbar || fehlendeSichtbar.length === 0"
            >
              <CheckIcon class="size-5" />
              <span>Alle abhaken</span>
            </Button>
          </ConfirmDialog>
        </div>

        <p
          v-if="sichtbar.length === 0"
          class="mb-0 py-6 text-slate-600 dark:text-gray-400"
        >
          {{ suchtext === '' ? 'Hier steht gerade niemand.' : 'Niemand mit diesem Namen gefunden.' }}
        </p>

        <section
          v-for="g in sichtbar"
          :key="g.id"
          :aria-label="g.name"
        >
          <div
            v-if="mitUeberschrift"
            class="mb-2 flex items-baseline justify-between gap-3 px-0.5"
          >
            <h2 class="mb-0 text-base font-semibold">{{ g.name }}</h2>
            <span class="shrink-0 text-slate-600 dark:text-gray-400"
              >{{ g.da }} von {{ gruppen.find(({ id }) => id === g.id)?.personen.length }} da</span
            >
          </div>

          <table
            v-if="alsTabelle"
            class="w-full"
          >
            <thead>
              <tr class="border-b-2 border-slate-300 text-left dark:border-gray-700">
                <th
                  v-for="[spalte, breite] in [
                    ['Person', 'w-[38%]'],
                    ['Stand', 'w-[24%]'],
                    ['Notfallkontakt', 'w-[20%]'],
                    ['Abgehakt von', 'w-[18%]'],
                  ]"
                  :key="spalte"
                  scope="col"
                  class="px-2.5 py-3.5 font-semibold"
                  :class="breite"
                >
                  {{ spalte }}
                </th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="person in g.personen"
                :key="person.id"
                class="even:bg-slate-50 dark:even:bg-slate-800"
              >
                <td class="px-2.5 py-2.5">
                  <span class="flex items-center gap-3.5">
                    <AbhakKnopf
                      :da="person.daSeit !== null"
                      :disabled="!abhakbar"
                      :name="vollerName(person)"
                      @toggle="umschalten(person)"
                    />
                    <span class="flex min-w-0 items-center gap-[11px]">
                      <span
                        class="size-8 shrink-0"
                        aria-hidden="true"
                      >
                        <UserLogo
                          :name="vollerName(person)"
                          :photo-id="person.person.photoId"
                        />
                      </span>
                      <span class="min-w-0">
                        <b class="block font-semibold">{{ vollerName(person) }}</b>
                        <span class="text-sm text-slate-600 dark:text-gray-400">{{ alter(person) }}</span>
                      </span>
                    </span>
                  </span>
                </td>
                <td class="px-2.5 py-2.5">
                  <span
                    v-if="person.daSeit"
                    class="font-semibold text-primary-800 dark:text-primary-400"
                    >seit {{ daSeitText(person.daSeit, tag) }} Uhr</span
                  >
                  <button
                    v-else
                    type="button"
                    :disabled="!abhakbar"
                    class="rounded-md focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-700"
                    :aria-label="`Ankunft von ${vollerName(person)} ändern`"
                    title="Ankunft ändern"
                    @click="ankunftOeffnen(person)"
                  >
                    <Badge
                      :color="person.kommtGegen ? 'warning' : 'danger'"
                      :text="person.kommtGegen ? `Kommt gegen ${uhrzeit(person.kommtGegen)}` : 'Fehlt noch'"
                    />
                  </button>
                </td>
                <td class="px-2.5 py-2.5 tabular-nums">
                  <a
                    v-if="telefon(person)"
                    :href="telLink(telefon(person)!)"
                    class="hover:underline"
                    >{{ telefon(person) }}</a
                  >
                </td>
                <td class="px-2.5 py-2.5">{{ person.abgehaktVon }}</td>
              </tr>
            </tbody>
          </table>

          <ul
            v-else
            class="-mx-2 flex flex-col gap-1 md:mx-0"
          >
            <li
              v-for="person in g.personen"
              :key="person.id"
              class="flex min-h-[68px] items-center gap-4 rounded-xl border-b px-3.5 md:min-h-[64px]"
              :class="
                person.daSeit
                  ? 'border-primary-50 bg-primary-50 dark:border-primary-950 dark:bg-primary-950'
                  : 'border-slate-200 dark:border-gray-700'
              "
            >
              <AbhakKnopf
                :da="person.daSeit !== null"
                :disabled="!abhakbar"
                :name="vollerName(person)"
                gross
                @toggle="umschalten(person)"
              />
              <button
                type="button"
                class="min-w-0 grow rounded-md text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-700"
                title="Ankunft und Notfallkontakte"
                @click="ankunftOeffnen(person)"
              >
                <b class="block text-[17px] font-semibold leading-[23px]">{{ vollerName(person) }}</b>
                <span class="text-[14.5px] leading-5 text-slate-600 dark:text-gray-400"
                  >{{ alter(person)
                  }}{{ !person.daSeit && person.kommtGegen ? `, kommt gegen ${uhrzeit(person.kommtGegen)}` : '' }}</span
                >
              </button>
              <span
                v-if="person.daSeit"
                class="shrink-0 font-semibold tabular-nums text-primary-800 dark:text-primary-400"
                >seit {{ daSeitText(person.daSeit, tag) }}</span
              >
              <a
                v-else-if="telefon(person)"
                :href="telLink(telefon(person)!)"
                :aria-label="`Notfallkontakt von ${vollerName(person)} anrufen`"
                class="flex size-11 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white dark:border-gray-700 dark:bg-transparent"
              >
                <PhoneIcon class="size-5" />
              </a>
            </li>
          </ul>
        </section>
      </div>
    </div>
  </div>

  <!-- Auf Papier stehen immer alle Gliederungen, mit Kästchen zum Abhaken von Hand -->
  <div class="hidden text-black print:block">
    <h1 class="mb-1 text-xl font-bold">Anwesenheit {{ veranstaltung?.name }}</h1>
    <p>{{ tag.format('dddd, D. MMMM YYYY') }}, {{ anzahl.da }} von {{ anzahl.alle }} da</p>
    <table
      v-for="g in gefiltert"
      :key="g.id"
      class="mb-6 w-full text-sm"
    >
      <caption class="pb-1 text-left text-base font-semibold">
        {{ g.name }}
      </caption>
      <thead>
        <tr class="border-b-2 border-black text-left">
          <th class="w-10 py-1">Da</th>
          <th class="py-1">Name</th>
          <th class="w-24 py-1">Alter</th>
          <th class="w-44 py-1">Stand</th>
          <th class="w-40 py-1">Notfallkontakt</th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="person in g.personen"
          :key="person.id"
          class="break-inside-avoid border-b border-gray-300"
        >
          <td class="py-1.5">
            <span class="flex size-4 items-center justify-center border border-black">{{ person.daSeit ? '×' : '' }}</span>
          </td>
          <td>{{ person.person.lastname }}, {{ person.person.firstname }}</td>
          <td>{{ alter(person) }}</td>
          <td>
            <template v-if="person.daSeit">seit {{ daSeitText(person.daSeit, tag) }} Uhr</template>
            <template v-else-if="person.kommtGegen">kommt gegen {{ uhrzeit(person.kommtGegen) }}</template>
          </td>
          <td>{{ telefon(person) }}</td>
        </tr>
      </tbody>
    </table>
  </div>

  <AnkunftSheet
    v-if="veranstaltungId"
    v-model:open="ankunftOffen"
    :person="ankunft"
    :veranstaltung-id="veranstaltungId"
    :saving="speichert"
    @save="ankuendigen"
  />
</template>
