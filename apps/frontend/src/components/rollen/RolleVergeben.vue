<script setup lang="ts">
import { PlusIcon, XMarkIcon } from '@heroicons/vue/24/outline'
import { useMutation, useQuery } from '@tanstack/vue-query'
import { computed, ref, watch } from 'vue'
import { toast } from 'vue-sonner'

import { apiClient } from '@/api'
import BasicInput from '@/components/BasicInputs/BasicInput.vue'
import BasicTypeahead from '@/components/BasicInputs/BasicTypeahead.vue'
import ActionMenu from '@/components/UIComponents/ActionMenu.vue'
import Button from '@/components/UIComponents/Button.vue'
import FormDialog from '@/components/UIComponents/FormDialog.vue'
import { errorMessage } from '@/composables/useVeranstaltungPatch'
import { alsTag } from '@/helpers/rollenzeitraum'
import { dayjs } from '@codeanker/helpers'
import type { RouterInput, RouterOutput } from '@codeanker/api'
import RechteKasten from './RechteKasten.vue'
import RollenAuswahl from './RollenAuswahl.vue'
import RollenZeitraum from './RollenZeitraum.vue'
import { useRollenAenderung } from './useRollenAenderung'

type Account = RouterOutput['rolle']['personen'][number]
type Ziel = { id: string; name: string }

const props = defineProps<{
  title?: string
  /** Steht schon fest, wer die Rolle bekommt, welche es ist oder wofür sie gilt, wird danach nicht gefragt */
  account?: { id: string; person: { firstname: string; lastname: string } }
  rolleId?: string
  veranstaltung?: Ziel
  gliederung?: Ziel
}>()
const emit = defineEmits<{ close: [] }>()

// Person
const eingabe = ref<Account | string | null>()
const neu = ref({ firstname: '', lastname: '' })
const personenSuchen = async (term: string) =>
  term.trim().length < 2 ? [] : apiClient.rolle.personen.query({ term: term.trim() })
const istAdresse = computed(() => typeof eingabe.value === 'string' && /^\S+@\S+\.\S+$/.test(eingabe.value.trim()))
const gewaehlt = computed(() => (eingabe.value && typeof eingabe.value === 'object' ? eingabe.value : undefined))
const vorname = computed(
  () => props.account?.person.firstname ?? gewaehlt.value?.person.firstname ?? (neu.value.firstname.trim() || 'die Person')
)
const personText = (wert: Account | string | null | undefined) =>
  wert && typeof wert === 'object' ? `${wert.person.firstname} ${wert.person.lastname}` : (wert ?? '')

const person = computed<RouterInput['rolle']['vergeben']['person'] | undefined>(() => {
  if (props.account) return { accountId: props.account.id }
  if (gewaehlt.value) return { accountId: gewaehlt.value.id }
  return istAdresse.value ? { email: String(eingabe.value).trim(), ...neu.value } : undefined
})

// Rolle
const festesZiel = computed(() => ({ veranstaltungId: props.veranstaltung?.id, gliederungId: props.gliederung?.id }))
const { data: rollen } = useQuery({
  queryKey: ['rolle', 'vergebbar', festesZiel],
  queryFn: () => apiClient.rolle.vergebbar.query(festesZiel.value),
})
const rolleId = ref(props.rolleId)
const rolle = computed(() => rollen.value?.find(({ id }) => id === rolleId.value))
const geltung = computed(() => rolle.value?.geltung)

// Gilt für
const { data: veranstaltungen } = useQuery({
  queryKey: ['rolle', 'veranstaltungen'],
  queryFn: () => apiClient.rolle.veranstaltungen.query(),
  enabled: computed(() => !props.gliederung && !props.veranstaltung),
})
const alle = ref(false)
const ziele = ref<Ziel[]>([])
const fest = computed(() => props.veranstaltung ?? props.gliederung)
watch(
  [geltung, veranstaltungen],
  ([art], [vorher]) => {
    if (fest.value || (art === vorher && ziele.value.length > 0)) return
    alle.value = false
    // Meist geht es um die nächste Veranstaltung
    const naechste = (veranstaltungen.value ?? []).filter(({ ende }) => !dayjs().isAfter(ende, 'day')).at(-1)
    ziele.value = art === 'VERANSTALTUNG' && naechste ? [naechste] : []
  },
  { immediate: true }
)
const waehle = (ziel: Ziel) => {
  alle.value = false
  ziele.value = [...ziele.value.filter(({ id }) => id !== ziel.id), ziel]
}
const auswahl = computed(() => [
  ...(veranstaltungen.value ?? [])
    .filter(({ id }) => !ziele.value.some((ziel) => ziel.id === id))
    .slice(0, 12)
    .map((veranstaltung) => ({ name: veranstaltung.name, onSelect: () => waehle(veranstaltung) })),
  { name: 'Alle Veranstaltungen', onSelect: () => ((alle.value = true), (ziele.value = [])) },
])

const gewaehlteGliederung = computed({
  get: () => undefined,
  set: (wert: Ziel | null | undefined) => wert && waehle(wert),
})
const gliederungenSuchen = (name: string) =>
  apiClient.gliederung.publicList.query({ filter: { name }, orderBy: [], pagination: { take: 100, skip: 0 } })

const giltFuer = computed<RouterInput['rolle']['vergeben']['ziele'] | undefined>(() => {
  if (geltung.value === 'PLATTFORM' || alle.value) return 'alle'
  const ids = fest.value ? [fest.value.id] : ziele.value.map(({ id }) => id)
  if (ids.length === 0) return undefined
  return geltung.value === 'GLIEDERUNG' ? { gliederungIds: ids } : { veranstaltungIds: ids }
})

const von = ref<Date | null>(null)
const bis = ref<Date | null>(null)

const neuLaden = useRollenAenderung()
const { mutate: vergeben, isPending } = useMutation({
  mutationFn: () =>
    apiClient.rolle.vergeben.mutate({
      person: person.value!,
      rolleId: rolleId.value!,
      ziele: giltFuer.value!,
      zeitraum: { von: alsTag(von.value), bis: alsTag(bis.value) },
    }),
  onSuccess: async () => {
    toast.success(`Rolle „${rolle.value?.name}“ vergeben`)
    emit('close')
    await neuLaden()
  },
  onError: (error) => toast.error(errorMessage(error, 'Die Rolle konnte nicht vergeben werden.')),
})

const fehler = ref('')
function absenden() {
  if (!person.value) fehler.value = 'Wähle eine Person aus der Liste oder trage eine E-Mail-Adresse ein.'
  else if (!giltFuer.value) fehler.value = 'Wähle aus, wofür die Rolle gilt.'
  else {
    fehler.value = ''
    vergeben()
  }
}
</script>

<template>
  <FormDialog
    :title="title ?? 'Rolle vergeben'"
    description="Die Person bekommt eine E-Mail."
    action="Rolle vergeben"
    :saving="isPending"
    @submit="absenden"
    @close="emit('close')"
  >
    <div v-if="!account">
      <BasicTypeahead
        v-model="eingabe"
        label="Person"
        required
        placeholder="Name oder E-Mail-Adresse"
        :query="personenSuchen"
        :input-formatter="personText"
        :result-formatter="(wert: Account) => `${personText(wert)}, ${wert.email}`"
      />
      <p class="mb-0 mt-1.5 text-sm text-slate-600 dark:text-gray-400">
        Ohne Account? Trage eine E-Mail-Adresse ein, dann geht eine Einladung raus.
      </p>
      <div
        v-if="istAdresse"
        class="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-2"
      >
        <BasicInput
          v-model="neu.firstname"
          label="Vorname"
          required
        />
        <BasicInput
          v-model="neu.lastname"
          label="Nachname"
          required
        />
      </div>
    </div>

    <RollenAuswahl
      v-model="rolleId"
      :rollen="rollen"
    />

    <div v-if="rolle">
      <span class="mb-1.5 block font-medium">Gilt für</span>
      <p
        v-if="geltung === 'PLATTFORM'"
        class="mb-0"
      >
        Gesamte Plattform
      </p>
      <template v-else>
        <ul class="flex flex-wrap items-center gap-2">
          <li
            v-if="fest"
            class="ziel"
          >
            {{ fest.name }}
          </li>
          <li
            v-if="alle"
            class="ziel"
          >
            Alle Veranstaltungen
          </li>
          <li
            v-for="ziel in fest ? [] : ziele"
            :key="ziel.id"
            class="ziel"
          >
            {{ ziel.name }}
            <button
              type="button"
              class="-mr-1 rounded p-0.5 focus-visible:ring-2 focus-visible:ring-primary-700"
              :aria-label="`${ziel.name} entfernen`"
              @click="ziele = ziele.filter(({ id }) => id !== ziel.id)"
            >
              <XMarkIcon class="size-3.5" />
            </button>
          </li>
          <li v-if="!fest && geltung === 'VERANSTALTUNG'">
            <ActionMenu :items="auswahl">
              <Button
                color="secondary"
                klein
                class="flex items-center"
              >
                <PlusIcon class="size-5" />
                <span>Veranstaltung</span>
              </Button>
            </ActionMenu>
          </li>
        </ul>
        <BasicTypeahead
          v-if="!fest && geltung === 'GLIEDERUNG'"
          :key="ziele.length"
          v-model="gewaehlteGliederung"
          class="mt-2"
          strict
          placeholder="Gliederung suchen"
          name="Gliederung suchen"
          :query="gliederungenSuchen"
          :input-formatter="(wert) => wert?.name ?? ''"
          :result-formatter="(wert) => wert.name"
        />
      </template>
    </div>

    <RollenZeitraum
      v-model:von="von"
      v-model:bis="bis"
    />

    <RechteKasten
      v-if="rolle"
      :rechte="rolle.rechte"
      :name="vorname"
    />
    <p
      v-if="fehler"
      role="alert"
      class="mb-0 text-danger-600 dark:text-danger-400"
    >
      {{ fehler }}
    </p>
  </FormDialog>
</template>

<style scoped>
.ziel {
  @apply inline-flex items-center gap-2 rounded-lg bg-primary-200 px-[11px] py-1.5 font-medium text-primary-800;
}
</style>
