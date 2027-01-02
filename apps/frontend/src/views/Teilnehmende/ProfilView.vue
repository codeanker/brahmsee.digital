<script setup lang="ts">
import { ArrowLeftIcon, ChevronRightIcon, PlusIcon, UserIcon } from '@heroicons/vue/24/outline'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { toast } from 'vue-sonner'

import { apiClient } from '@/api'
import Stammdaten, { type IStammdaten } from '@/components/forms/anmeldung/Stammdaten.vue'
import Button from '@/components/UIComponents/Button.vue'
import Card from '@/components/UIComponents/Card.vue'
import FormDialog from '@/components/UIComponents/FormDialog.vue'
import Loading from '@/components/UIComponents/Loading.vue'
import PageHeader from '@/components/UIComponents/PageHeader.vue'
import UserLogo from '@/components/UIComponents/UserLogo.vue'
import { loggedInAccount } from '@/composables/useAuthentication'
import { useRouteTitle } from '@/composables/useRouteTitle'
import { errorMessage } from '@/composables/useVeranstaltungPatch'
import { formatAge } from '@/helpers/formatAge'
import { EssgewohnheitMapping, NahrungsmittelIntoleranzMapping, type RouterOutput } from '@codeanker/api'
import ProfilKonto from './ProfilKonto.vue'
import ProfilPerson from './ProfilPerson.vue'

const { setTitle } = useRouteTitle()
setTitle('Profil')

const route = useRoute()
const router = useRouter()
const queryClient = useQueryClient()

const { data: personen, isPending } = useQuery({
  queryKey: ['person', 'eigeneList'],
  queryFn: () => apiClient.person.eigeneList.query(),
})
type Eigene = RouterOutput['person']['eigeneList'][number]

/** Auf dem Smartphone öffnet erst die Auswahl eine Person, am Schreibtisch steht die erste gleich daneben */
const inAdresse = computed(() => personen.value?.find(({ id }) => id === route.params.personId))
const person = computed(() => inAdresse.value ?? personen.value?.at(0))
const selbst = computed(() => personen.value?.find((p) => p.istSelbst))
const kinder = computed(() => personen.value?.filter((p) => !p.istSelbst) ?? [])

function essen({ essgewohnheit, nahrungsmittelIntoleranzen, weitereIntoleranzen }: Eigene) {
  if (!essgewohnheit) return 'Verpflegung noch offen'
  return [
    EssgewohnheitMapping[essgewohnheit].human,
    ...nahrungsmittelIntoleranzen.map((i) => `ohne ${NahrungsmittelIntoleranzMapping[i].human}`),
    ...weitereIntoleranzen.map((i) => `ohne ${i}`),
  ].join(', ')
}

const neu = ref<IStammdaten>()
function hinzufuegen() {
  neu.value = { firstname: '', lastname: selbst.value?.lastname ?? '', birthday: null, gender: null }
}
const { mutate: anlegen, isPending: legtAn } = useMutation({
  mutationFn: ({ birthday, gender, ...angaben }: IStammdaten) =>
    // Das Formular verlangt beides, bevor es abschickt
    apiClient.person.eigeneCreate.mutate({ ...angaben, birthday: birthday!, gender: gender! }),
  onSuccess: async ({ id }) => {
    await queryClient.invalidateQueries({ queryKey: ['person'] })
    toast.success(`${neu.value?.firstname} ist angelegt.`)
    neu.value = undefined
    await router.push({ name: 'Profil', params: { personId: id } })
  },
  onError: (error) => toast.error(errorMessage(error, 'Die Person konnte nicht angelegt werden.')),
})
</script>

<template>
  <Loading
    v-if="isPending"
    color="primary"
  />
  <template v-else>
    <RouterLink
      v-if="inAdresse"
      :to="{ name: 'Profil' }"
      class="mb-4 flex min-h-10 items-center gap-2 font-medium text-primary-700 dark:text-primary-400 lg:hidden"
    >
      <ArrowLeftIcon class="size-5" /> Profil
    </RouterLink>
    <PageHeader
      title="Profil"
      description="Einmal gepflegt, bei jeder Anmeldung schon ausgefüllt."
      :class="{ 'max-lg:hidden': inAdresse }"
    />

    <div class="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,2.8fr)]">
      <div
        class="flex min-w-0 flex-col gap-5"
        :class="{ 'max-lg:hidden': inAdresse }"
      >
        <Card
          title="Personen"
          class="max-lg:hidden"
        >
          <nav
            aria-label="Personen"
            class="-mx-2 mb-3.5 flex flex-col gap-[3px]"
          >
            <RouterLink
              v-for="p in personen"
              :key="p.id"
              :to="{ name: 'Profil', params: { personId: p.id } }"
              :aria-current="p.id === person?.id ? 'page' : undefined"
              class="flex items-center gap-[13px] rounded-[11px] px-[13px] py-[11px]"
              :class="p.id === person?.id ? 'bg-primary-100 dark:bg-primary-950' : 'hover:bg-gray-50 dark:hover:bg-gray-800'"
            >
              <UserLogo
                :firstname="p.firstname"
                :lastname="p.lastname"
                :photo-id="p.photoId"
                css-classes="size-10 shrink-0"
              />
              <span class="min-w-0 grow">
                <b class="block truncate font-semibold">{{ p.firstname }} {{ p.lastname }}</b>
                <span class="text-sm text-gray-600 dark:text-gray-400">{{
                  p.istSelbst ? 'Das bist du' : formatAge(p.birthday)
                }}</span>
              </span>
              <ChevronRightIcon
                class="size-4 shrink-0"
                aria-hidden="true"
              />
            </RouterLink>
          </nav>
          <Button
            color="outline"
            class="flex items-center"
            @click="hinzufuegen"
          >
            <PlusIcon class="size-[18px]" />
            <span>Person hinzufügen</span>
          </Button>
        </Card>

        <!-- Smartphone: Listen ohne Rahmen -->
        <div class="flex flex-col gap-5 lg:hidden">
          <RouterLink
            v-if="selbst"
            :to="{ name: 'Profil', params: { personId: selbst.id } }"
            class="flex items-center gap-3.5"
          >
            <UserLogo
              :firstname="selbst.firstname"
              :lastname="selbst.lastname"
              :photo-id="selbst.photoId"
              css-classes="size-[60px] shrink-0 [&>div]:text-[22px]"
            />
            <span class="min-w-0">
              <b class="block text-xl font-[650]">{{ selbst.firstname }} {{ selbst.lastname }}</b>
              <span class="block truncate text-base text-gray-600 dark:text-gray-400">{{ loggedInAccount?.email }}</span>
            </span>
          </RouterLink>
          <section aria-label="Meine Kinder">
            <h2 class="mb-0 text-base font-semibold text-gray-600 dark:text-gray-400">Meine Kinder</h2>
            <RouterLink
              v-for="p in kinder"
              :key="p.id"
              :to="{ name: 'Profil', params: { personId: p.id } }"
              class="flex min-h-[60px] items-center gap-3.5 border-b border-gray-200 dark:border-gray-700"
            >
              <UserIcon
                class="size-5 shrink-0 text-primary-700 dark:text-primary-400"
                aria-hidden="true"
              />
              <span class="min-w-0 grow">
                <span class="block text-lg font-medium leading-6">{{ p.firstname }}, {{ formatAge(p.birthday) }}</span>
                <span class="block text-gray-600 dark:text-gray-400">{{ essen(p) }}</span>
              </span>
              <ChevronRightIcon
                class="size-4 shrink-0"
                aria-hidden="true"
              />
            </RouterLink>
            <button
              type="button"
              class="flex min-h-[60px] w-full items-center gap-3.5 border-b border-gray-200 text-left text-lg font-medium dark:border-gray-700"
              @click="hinzufuegen"
            >
              <PlusIcon
                class="size-5 shrink-0 text-primary-700 dark:text-primary-400"
                aria-hidden="true"
              />
              Weitere Person hinzufügen
            </button>
          </section>
        </div>

        <ProfilKonto />
      </div>

      <ProfilPerson
        v-if="person"
        :key="person.id"
        :person-id="person.id"
        :ist-selbst="person.istSelbst"
        :loeschbar="person.loeschbar"
        :foto-gefragt="person.fotoGefragt"
        :class="{ 'max-lg:hidden': !inAdresse }"
      />
    </div>

    <FormDialog
      v-if="neu"
      title="Person hinzufügen"
      description="Alles Weitere kannst du danach im Profil ergänzen."
      action="Anlegen"
      :saving="legtAn"
      @submit="anlegen(neu)"
      @close="neu = undefined"
    >
      <Stammdaten v-model="neu" />
    </FormDialog>
  </template>
</template>
