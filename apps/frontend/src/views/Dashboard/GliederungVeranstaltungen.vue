<script setup lang="ts">
import { PlusIcon } from '@heroicons/vue/24/outline'
import { useQuery } from '@tanstack/vue-query'
import { computed } from 'vue'

import { apiClient } from '@/api'
import Button from '@/components/UIComponents/Button.vue'
import Loading from '@/components/UIComponents/Loading.vue'
import PageHeader from '@/components/UIComponents/PageHeader.vue'
import VeranstaltungCard from '@/components/UIComponents/VeranstaltungCard.vue'
import { eigeneGliederung } from '@/composables/useAuthentication'
import { darfInGliederung, verwaltetVeranstaltung } from '@/composables/useRechte'
import { useRouteTitle } from '@/composables/useRouteTitle'
import { VeranstaltungArtMapping } from '@codeanker/api'
import { dayjs, formatDateWith } from '@codeanker/helpers'

const { setTitle } = useRouteTitle()
setTitle('Veranstaltungen')

const { data: veranstaltungen } = useQuery({
  queryKey: ['veranstaltung', 'list'],
  queryFn: () => apiClient.veranstaltung.list.query(),
})

const vorbei = ({ ende }: { ende: Date }) => dayjs().isAfter(ende, 'day')
const zeit = ({ beginn }: { beginn: Date }) => dayjs(beginn).valueOf()

/** Dazu gehören auch Veranstaltungen, in denen die Person eine Rolle hat. Erst was noch kommt, danach das Vergangene, das neueste zuerst */
const eigene = computed(() =>
  (veranstaltungen.value ?? [])
    .filter(({ id, unterveranstaltungen }) => unterveranstaltungen.length > 0 || verwaltetVeranstaltung(id))
    .sort((a, b) => Number(vorbei(a)) - Number(vorbei(b)) || (vorbei(a) ? zeit(b) - zeit(a) : zeit(a) - zeit(b)))
)
const vomLandesverband = computed(() =>
  (veranstaltungen.value ?? [])
    .filter((v) => v.unterveranstaltungen.length === 0 && !verwaltetVeranstaltung(v.id) && !vorbei(v) && !dayjs().isAfter(v.meldeschluss))
    .sort((a, b) => zeit(a) - zeit(b))
)

const datum = 'dd, DD.MM.YYYY'
</script>

<template>
  <Loading
    v-if="!veranstaltungen"
    color="primary"
  />
  <template v-else>
    <PageHeader
      title="Eure Veranstaltungen"
      :description="eigeneGliederung ? `Von der ${eigeneGliederung.name} erstellt` : undefined"
    />
    <div
      v-if="eigene.length > 0"
      class="grid grid-cols-1 gap-3 md:grid-cols-2 md:gap-5 xl:grid-cols-3"
    >
      <VeranstaltungCard
        v-for="veranstaltung in eigene"
        :key="veranstaltung.id"
        :veranstaltung="veranstaltung"
      />
    </div>
    <p
      v-else
      class="mb-0 text-slate-600 dark:text-gray-400"
    >
      Ihr habt noch keine eigene Veranstaltung erstellt.
    </p>

    <section
      v-if="darfInGliederung('ausschreibungen.bearbeiten')"
      class="mt-12"
      aria-labelledby="landesverband"
    >
      <h2
        id="landesverband"
        class="mb-1 text-2xl font-bold tracking-tight"
      >
        Vom Landesverband
      </h2>
      <p class="mb-5 text-slate-600 dark:text-gray-400">
        {{
          vomLandesverband.length > 0
            ? 'Zu diesen Hauptveranstaltungen könnt ihr eine eigene Veranstaltung mit Marketingseite erstellen'
            : 'Zurzeit gibt es keine weitere Hauptveranstaltung mit offener Anmeldung.'
        }}
      </p>
      <ul class="flex flex-col gap-3.5">
        <li
          v-for="{ id, name, art, beginn, ende, ort } in vomLandesverband"
          :key="id"
          class="card flex flex-col justify-between gap-4 md:flex-row md:items-center"
        >
          <div>
            <p class="mb-0 text-sm text-slate-600 dark:text-gray-400">{{ VeranstaltungArtMapping[art].human }}</p>
            <h3 class="mb-1 text-lg font-semibold leading-snug">{{ name }}</h3>
            <p class="mb-0">
              <template v-if="!dayjs(beginn).isSame(ende, 'day')">{{ formatDateWith(beginn, datum) }} bis </template
              >{{ formatDateWith(ende, datum)
              }}<template v-if="ort">, {{ ort.name }}</template>
            </p>
          </div>
          <Button
            class="flex shrink-0 items-center"
            :aria-label="`Eigene Veranstaltung zu ${name} erstellen`"
            :to="{ name: 'UnterveranstaltungCreate', params: { veranstaltungId: id } }"
          >
            <PlusIcon class="size-5" />
            <span>Eigene Veranstaltung erstellen</span>
          </Button>
        </li>
      </ul>
    </section>
  </template>
</template>
