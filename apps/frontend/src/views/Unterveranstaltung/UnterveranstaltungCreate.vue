<script setup lang="ts">
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { computed, ref, useTemplateRef, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { toast } from 'vue-sonner'

import { apiClient } from '@/api'
import BasicInput from '@/components/BasicInputs/BasicInput.vue'
import BasicSelect from '@/components/BasicInputs/BasicSelect.vue'
import BasicTypeahead from '@/components/BasicInputs/BasicTypeahead.vue'
import { toAngaben, toAngabenData, type Angaben } from '@/components/forms/unterveranstaltung/angaben'
import AngabenFields from '@/components/forms/unterveranstaltung/AngabenFields.vue'
import type { Marketing } from '@/components/oeffentlich/marketing'
import MarketingVorschau from '@/components/oeffentlich/MarketingVorschau.vue'
import Button from '@/components/UIComponents/Button.vue'
import Card from '@/components/UIComponents/Card.vue'
import Loading from '@/components/UIComponents/Loading.vue'
import PageHeader from '@/components/UIComponents/PageHeader.vue'
import { darf } from '@/composables/useRechte'
import { useRouteTitle } from '@/composables/useRouteTitle'
import { errorMessage } from '@/composables/useVeranstaltungPatch'
import { UnterveranstaltungTypeMapping, getEnumOptions, type RouterInput } from '@codeanker/api'
import { ValidateForm } from '@codeanker/validation'
import VomLandesverband from './VomLandesverband.vue'

const route = useRoute()
const router = useRouter()
const queryClient = useQueryClient()
const veranstaltungId = computed(() => route.params.veranstaltungId as string)
/** Mit einer Rolle in der Veranstaltung legt man für jede Gliederung an, sonst nur für die eigene */
const fuerAlle = computed(() => darf('ausschreibungen.bearbeiten', { veranstaltungId: veranstaltungId.value }))
const titel = computed(() => (fuerAlle.value ? 'Ausschreibung anlegen' : 'Eigene Veranstaltung erstellen'))

const { setTitle } = useRouteTitle()
watch(titel, setTitle, { immediate: true })

const { data: vorlage } = useQuery({
  queryKey: ['unterveranstaltung', 'vorlage', veranstaltungId],
  meta: { seite: true },
  queryFn: () => apiClient.unterveranstaltung.vorlage.query({ veranstaltungId: veranstaltungId.value }),
  // Ein Vorschlag darf nicht überschreiben, was gerade eingetippt wird
  staleTime: Infinity,
  gcTime: 0,
})

const form = ref<Angaben>()
const kopf = ref({ heroTitle: '', heroSubtitle: '' })
const fuer = ref<{ gliederung?: { id: string; name: string }; type: 'GLIEDERUNG' | 'CREW' }>({ type: 'GLIEDERUNG' })
watch(
  vorlage,
  (value) => {
    if (!value) return
    const { meldebeginn, meldeschluss, teilnahmegebuehr } = value.veranstaltung
    form.value = {
      ...toAngaben({
        ...value.angaben,
        meldebeginn,
        meldeschluss,
        teilnahmegebuehr,
        maxTeilnehmende: 0,
        beschreibung: '',
        anreise: '',
        rueckreise: '',
      }),
      maxTeilnehmende: undefined,
    }
    // Das Ergebnis der Abfrage ist schreibgeschützt
    kopf.value = { ...value.kopf }
  },
  { immediate: true }
)

const gliederung = computed(() => vorlage.value?.gliederung ?? fuer.value.gliederung)
const uebernommen = computed(() => {
  const { bedingungen, kontaktName, kontaktTelefon, packliste } = vorlage.value?.angaben ?? {}
  return !!(bedingungen || kontaktName || kontaktTelefon || packliste?.length)
})

const vorschau = computed<Marketing | undefined>(() => {
  if (!vorlage.value || !form.value) return undefined
  const { veranstaltung } = vorlage.value
  return {
    id: veranstaltung.id,
    gliederung: { name: gliederung.value?.name ?? 'Gliederung' },
    veranstaltung,
    kontaktName: null,
    kontaktTelefon: null,
    meldebeginn: form.value.meldebeginn ?? veranstaltung.meldebeginn,
    meldeschluss: form.value.meldeschluss ?? veranstaltung.meldeschluss,
    freiePlaetze: form.value.maxTeilnehmende || 1,
    teilnahmegebuehr: form.value.teilnahmegebuehr ?? 0,
    faqs: {},
    gestaltung: vorlage.value.gestaltung,
    gruende: [],
    heroImages: [],
    landingSettings: {
      ...kopf.value,
      eventDetailsTitle: '',
      eventDetailsContent: '',
      miscellaneousVisible: false,
      miscellaneousTitle: null,
      miscellaneousSubtitle: null,
      faqVisible: false,
      faqEmail: null,
      instagramVisible: null,
      instagramUrl: null,
      facebookVisible: null,
      facebookUrl: null,
    },
  }
})

async function gliederungen(name: string) {
  return apiClient.gliederung.publicList.query({
    filter: { name },
    orderBy: [],
    pagination: { take: 100, skip: 0 },
  })
}

const { mutate: anlegen, isPending } = useMutation({
  mutationFn: ({ data, ...rest }: RouterInput['unterveranstaltung']['gliederungCreate']) =>
    fuerAlle.value
      ? apiClient.unterveranstaltung.verwaltungCreate.mutate({
          ...rest,
          data: { ...data, gliederungId: fuer.value.gliederung!.id, type: fuer.value.type },
        })
      : apiClient.unterveranstaltung.gliederungCreate.mutate({ ...rest, data }),
  onSuccess: async ({ id }, { data }) => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['veranstaltung'] }),
      queryClient.invalidateQueries({ queryKey: ['unterveranstaltung'] }),
    ])
    toast.success(data.veroeffentlicht ? 'Die Seite ist veröffentlicht' : 'Als Entwurf gespeichert')
    await router.push({ name: 'UnterveranstaltungDetail', params: { unterveranstaltungId: id } })
  },
  onError: (error) => toast.error(errorMessage(error, 'Die Veranstaltung konnte nicht erstellt werden.')),
})

const formular = useTemplateRef<InstanceType<typeof ValidateForm>>('formular')
async function speichern(veroeffentlicht: boolean) {
  const pruefung = await formular.value?.validate()
  if (!pruefung?.valid || !form.value) return
  anlegen({
    data: { ...toAngabenData(form.value), veranstaltungId: veranstaltungId.value, veroeffentlicht },
    kopf: { heroTitle: kopf.value.heroTitle, heroSubtitle: kopf.value.heroSubtitle ?? '' },
  })
}
</script>

<template>
  <Loading
    v-if="!vorlage || !form || !vorschau"
    color="primary"
  />
  <template v-else>
    <PageHeader
      :title="titel"
      :description="
        vorlage.gliederung
          ? `${vorlage.gliederung.name} beim ${vorlage.veranstaltung.name}`
          : `Für ${vorlage.veranstaltung.name}`
      "
    />
    <ValidateForm
      ref="formular"
      class="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,14fr)_minmax(0,13fr)]"
      @submit="speichern(true)"
    >
      <div class="flex min-w-0 flex-col gap-5">
        <VomLandesverband
          :veranstaltung="vorlage.veranstaltung"
          mit-name
        />

        <Card
          v-if="fuerAlle"
          title="Für wen"
        >
          <div class="felder-zeile">
            <BasicTypeahead
              v-model="fuer.gliederung"
              :query="gliederungen"
              :input-formatter="(result) => result?.name"
              :result-formatter="(result) => result.name"
              strict
              label="Gliederung"
              required
              placeholder="Name eingeben"
            />
            <BasicSelect
              v-model="fuer.type"
              required
              label="Art der Ausschreibung"
              :options="getEnumOptions(UnterveranstaltungTypeMapping)"
            />
          </div>
        </Card>

        <Card
          :title="fuerAlle ? 'Angaben' : 'Eure Angaben'"
          :description="`Bei der Hauptveranstaltung ${vorlage.freiePlaetze === 1 ? 'ist noch 1 Platz' : `sind noch ${vorlage.freiePlaetze} Plätze`} frei.`"
        >
          <AngabenFields
            v-model="form"
            :meldezeitraum="vorlage.veranstaltung"
            plaetze-zuerst
          />
          <p
            v-if="uebernommen"
            class="mb-0 mt-4 text-gray-600 dark:text-gray-400"
          >
            Bedingungen, Kontakt und Packliste kommen aus eurer letzten Veranstaltung. Ihr findet sie danach unter
            Einstellungen.
          </p>
        </Card>

        <section
          class="overflow-hidden rounded-xl border border-gray-200 dark:border-gray-700"
          aria-labelledby="marketingseite"
        >
          <div class="p-5">
            <h2
              id="marketingseite"
              class="mb-1 text-lg font-semibold"
            >
              Marketingseite
            </h2>
            <p class="mb-4 text-gray-600 dark:text-gray-400">
              Beschreibung, Bilder und Fragen sind vorausgefüllt.
              {{ fuerAlle ? 'Sie lassen sich danach ändern.' : 'Ihr könnt sie danach ändern.' }}
            </p>
            <div class="flex flex-col gap-4">
              <BasicInput
                v-model="kopf.heroTitle"
                label="Titel"
                required
              />
              <BasicInput
                v-model="kopf.heroSubtitle"
                label="Untertitel"
              />
            </div>
          </div>
          <div
            class="flex flex-wrap items-center justify-between gap-3 border-t border-gray-200 bg-gray-50 px-5 py-3.5 dark:border-gray-700 dark:bg-gray-900"
          >
            <p class="mb-0 min-w-0 grow basis-36 text-gray-600 max-sm:basis-full dark:text-gray-400">
              Die Seite ist erst nach dem Veröffentlichen sichtbar.
            </p>
            <div class="flex flex-wrap gap-2 sm:shrink-0">
              <Button
                color="outline"
                :disabled="isPending"
                @click="speichern(false)"
                >Als Entwurf speichern</Button
              >
              <Button
                type="submit"
                :disabled="isPending"
                >Veröffentlichen</Button
              >
            </div>
          </div>
        </section>
      </div>

      <section
        class="min-w-0 rounded-xl border border-gray-200 bg-gray-50 p-[18px] dark:border-gray-700 dark:bg-gray-900"
        aria-labelledby="vorschau"
      >
        <h2
          id="vorschau"
          class="mb-3.5 text-lg font-semibold"
        >
          {{ fuerAlle ? 'So sieht die Seite aus' : 'So sieht eure Seite aus' }}
        </h2>
        <div class="aspect-[10/11] overflow-hidden rounded-xl">
          <MarketingVorschau :seite="vorschau" />
        </div>
      </section>
    </ValidateForm>
  </template>
</template>
