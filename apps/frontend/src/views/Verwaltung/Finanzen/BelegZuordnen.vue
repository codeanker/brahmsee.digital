<script setup lang="ts">
import { formatCent, formatDate } from '@codeanker/helpers'
import { ValidateForm } from '@codeanker/validation'
import {
  ArrowDownTrayIcon,
  ArrowPathIcon,
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  MagnifyingGlassMinusIcon,
  MagnifyingGlassPlusIcon,
} from '@heroicons/vue/24/outline'
import { useQuery } from '@tanstack/vue-query'
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import { apiClient } from '@/api'
import BasicInput from '@/components/BasicInputs/BasicInput.vue'
import BasicSelect from '@/components/BasicInputs/BasicSelect.vue'
import Button from '@/components/UIComponents/Button.vue'
import Card from '@/components/UIComponents/Card.vue'
import DatenListe from '@/components/UIComponents/DatenListe.vue'
import Loading from '@/components/UIComponents/Loading.vue'
import PageHeader from '@/components/UIComponents/PageHeader.vue'
import RadioKarten from '@/components/UIComponents/RadioKarten.vue'
import Umschalter from '@/components/UIComponents/Umschalter.vue'
import { darf } from '@/composables/useRechte'
import { useRouteTitle } from '@/composables/useRouteTitle'
import { useSpeichern } from '@/composables/useSpeichern'
import AuslagePerson from './AuslagePerson.vue'
import BelegBild from '@/components/Belege/BelegBild.vue'
import { alsEingabe, leereBuchung } from './buchungForm'
import BuchungFelder from './BuchungFelder.vue'
import { useFinanzen, useFinanzrechte } from './useFinanzen'

const { setTitle } = useRouteTitle()
setTitle('Beleg zuordnen')

const route = useRoute()
const router = useRouter()
const { veranstaltungId, veranstaltung } = useFinanzrechte()
const { data: eingang } = useFinanzen('eingang')
const { data: buchungen } = useFinanzen('buchungen')
const { data: finanzen } = useFinanzen('get')

const stelle = computed(() => eingang.value?.findIndex(({ id }) => id === route.params.belegId) ?? -1)
const beleg = computed(() => eingang.value?.[stelle.value])
const nachbar = (schritt: number) => eingang.value?.[stelle.value + schritt]?.id
const zuBeleg = (belegId: string) => ({ name: 'Finanzen Beleg zuordnen', params: { veranstaltungId: veranstaltungId.value, belegId } })
const zumEingang = computed(() => ({
  name: 'Finanzen Belege',
  params: { veranstaltungId: veranstaltungId.value },
  query: { ansicht: 'eingang' },
}))
const weiter = (belegId?: string) => router.replace(belegId ? zuBeleg(belegId) : zumEingang.value)

const { data: veranstaltungen } = useQuery({
  queryKey: ['veranstaltung', 'list'],
  queryFn: () => apiClient.veranstaltung.list.query(),
})
const veranstaltungOptionen = computed(() =>
  (veranstaltungen.value ?? [])
    .filter(({ id }) => id === veranstaltungId.value || darf('finanzen.bearbeiten', { veranstaltungId: id }))
    .map(({ id, name }) => ({ value: id, label: name }))
)
/** Ein Beleg ohne Veranstaltung kann zu jeder gehören */
const wechseln = (id: unknown) =>
  id !== veranstaltungId.value &&
  router.replace({ name: 'Finanzen Beleg zuordnen', params: { veranstaltungId: String(id), belegId: beleg.value!.id } })

const drehung = ref(0)
const gross = ref(false)
const art = ref<'vorhanden' | 'neu'>('vorhanden')
const buchungId = ref('')
const form = ref(leereBuchung())
const personId = ref<string>()
const gegenueber = ref('')

const ohneBeleg = computed(() =>
  (buchungen.value ?? [])
    .filter(({ belegFehlt }) => belegFehlt)
    .map((buchung) => ({ ...buchung, passt: buchung.betrag === beleg.value?.betrag }))
    .sort((a, b) => Number(b.passt) - Number(a.passt))
)
const optionen = computed(() =>
  ohneBeleg.value.map(({ id, betreff, datum, gegenueber: an, posten, betrag, passt }) => ({
    value: id,
    label: betreff,
    description: [formatDate(datum), an, posten?.name].filter(Boolean).join(', '),
    wert: formatCent(betrag),
    hinweis: passt ? 'Betrag passt' : undefined,
  }))
)

// Mit jedem Beleg beginnt das Formular von vorn. Danach darf ein Nachladen keine Eingaben überschreiben.
let vorbereitet = ''
watch(
  [beleg, buchungen],
  ([neu]) => {
    if (!neu || !buchungen.value || vorbereitet === `${veranstaltungId.value}/${neu.id}`) return
    vorbereitet = `${veranstaltungId.value}/${neu.id}`
    drehung.value = 0
    gross.value = false
    const treffer = ohneBeleg.value.find(({ passt }) => passt)
    buchungId.value = treffer?.id ?? ''
    art.value = treffer || (neu.betrag === null && ohneBeleg.value.length > 0) ? 'vorhanden' : 'neu'
    form.value = leereBuchung({
      betreff: neu.notiz ?? '',
      betrag: neu.betrag,
      datum: neu.createdAt,
      zahlweg: neu.von ? 'AUSGELEGT' : 'BANK',
    })
    personId.value = neu.von?.id
    gegenueber.value = ''
  },
  { immediate: true }
)

const { mutate: speichern, isPending } = useSpeichern(
  async () => {
    const naechster = nachbar(1) ?? nachbar(-1)
    const belegId = beleg.value!.id
    const meldung = art.value === 'vorhanden' ? 'Beleg zugeordnet' : 'Beleg gebucht'
    if (art.value === 'vorhanden') {
      await apiClient.finanzen.belegZuordnen.mutate({ veranstaltungId: veranstaltungId.value!, belegId, buchungId: buchungId.value })
    } else {
      const ausgelegt = form.value.zahlweg === 'AUSGELEGT'
      await apiClient.finanzen.buchungCreate.mutate({
        ...alsEingabe(form.value),
        veranstaltungId: veranstaltungId.value!,
        richtung: 'AUSGABE',
        gegenueber: ausgelegt ? '' : gegenueber.value,
        personId: ausgelegt ? personId.value : undefined,
        belegId,
      })
    }
    // Vor dem Nachladen weitergehen, sonst fehlt der Beleg kurz auf der eigenen Seite
    await weiter(naechster)
    return meldung
  },
  {
    laedt: [['finanzen']],
    erfolg: (meldung) => meldung,
    fehler: 'Der Beleg konnte nicht zugeordnet werden.',
  }
)

const daten = computed(() => {
  if (!beleg.value) return []
  const { von, createdAt, notiz, betrag, datei } = beleg.value
  return [
    { name: 'Von', wert: von?.name ?? '–' },
    { name: 'Am', wert: formatDate(createdAt) },
    { name: 'Notiz', wert: notiz ?? '–' },
    ...(betrag === null ? [] : [{ name: 'Betrag', wert: formatCent(betrag) }]),
    { name: 'Art', wert: datei.pdf ? 'PDF' : 'Foto' },
  ]
})
</script>

<template>
  <div>
    <PageHeader
      title="Beleg zuordnen"
      :description="beleg && eingang ? `Beleg ${stelle + 1} von ${eingang.length} im Eingang` : undefined"
    >
      <template v-if="beleg">
        <Button
          color="outline"
          class="flex items-center"
          :disabled="!nachbar(-1)"
          @click="weiter(nachbar(-1))"
        >
          <ChevronLeftIcon class="size-5" />
          <span>Vorheriger</span>
        </Button>
        <Button
          color="outline"
          class="flex items-center"
          :disabled="!nachbar(1)"
          @click="weiter(nachbar(1))"
        >
          <span>Nächster</span>
          <ChevronRightIcon class="size-5" />
        </Button>
      </template>
    </PageHeader>
    <Loading v-if="!eingang || !buchungen" />
    <template v-else-if="!beleg">
      <p>Dieser Beleg liegt nicht mehr im Eingang. Er ist schon zugeordnet oder gelöscht.</p>
      <Button :to="zumEingang">Zum Eingang</Button>
    </template>
    <ValidateForm
      v-else
      :key="`${veranstaltungId}/${beleg.id}`"
      class="grid grid-cols-1 items-start gap-7 lg:grid-cols-[4fr_5fr]"
      @submit="speichern()"
    >
      <div class="flex min-w-0 flex-col gap-5">
        <BelegBild
          :datei="beleg.datei"
          :drehung="drehung"
          :gross="gross"
          class="h-[320px] rounded-xl lg:h-[500px]"
        />
        <div class="flex flex-wrap gap-2">
          <template v-if="!beleg.datei.pdf">
            <Button
              color="outline"
              class="flex items-center"
              @click="drehung += 90"
            >
              <ArrowPathIcon class="size-5" />
              <span>Drehen</span>
            </Button>
            <Button
              color="outline"
              class="flex items-center"
              :aria-pressed="gross"
              @click="gross = !gross"
            >
              <component
                :is="gross ? MagnifyingGlassMinusIcon : MagnifyingGlassPlusIcon"
                class="size-5"
              />
              <span>{{ gross ? 'Verkleinern' : 'Vergrößern' }}</span>
            </Button>
          </template>
          <Button
            v-if="beleg.datei.url"
            color="outline"
            class="flex items-center"
            :href="beleg.datei.url"
          >
            <ArrowDownTrayIcon class="size-5" />
            <span>Original laden</span>
          </Button>
        </div>
        <Card title="Hochgeladen">
          <DatenListe :daten="daten" />
        </Card>
      </div>

      <div class="min-w-0">
        <Card title="Wozu gehört der Beleg?">
          <div class="flex flex-col gap-5">
            <Umschalter
              v-model="art"
              class="self-start"
              label="Buchung"
              :optionen="[
                { wert: 'vorhanden', text: 'Vorhandene Buchung' },
                { wert: 'neu', text: 'Neue Buchung' },
              ]"
            />
            <div>
              <BasicSelect
                :model-value="veranstaltungId ?? ''"
                label="Veranstaltung"
                :options="beleg.veranstaltungId ? [{ value: veranstaltungId!, label: veranstaltung?.name ?? '' }] : veranstaltungOptionen"
                :disabled="beleg.veranstaltungId !== null"
                @update:model-value="wechseln"
              />
              <p class="mb-0 mt-1.5 text-sm text-slate-600 dark:text-gray-400">
                {{
                  beleg.veranstaltungId
                    ? 'Der Beleg ist für diese Veranstaltung hochgeladen.'
                    : 'Belege ohne Veranstaltung stehen im Eingang jeder Veranstaltung.'
                }}
              </p>
            </div>
            <template v-if="art === 'vorhanden'">
              <p
                v-if="optionen.length === 0"
                class="mb-0"
              >
                Alle Buchungen haben schon einen Beleg.
              </p>
              <RadioKarten
                v-else
                v-model="buchungId"
                :label="`${optionen.length === 1 ? '1 Buchung hat' : `${optionen.length} Buchungen haben`} noch keinen Beleg. Der passende Betrag steht oben.`"
                :options="optionen"
              />
            </template>
            <template v-else>
              <BuchungFelder
                v-model="form"
                :bereiche="finanzen?.bereiche ?? []"
              />
              <AuslagePerson
                v-if="form.zahlweg === 'AUSGELEGT'"
                v-model="personId"
                :text="`bekommt ${formatCent(form.betrag ?? 0)} zurück`"
              />
              <BasicInput
                v-else
                v-model="gegenueber"
                label="An wen?"
                placeholder="z.B. Baumarkt"
                :maxlength="200"
              />
            </template>
          </div>
        </Card>
        <div class="mt-5 flex flex-wrap justify-end gap-2">
          <Button
            color="outline"
            @click="weiter(nachbar(1))"
            >Später</Button
          >
          <Button
            type="submit"
            class="flex items-center"
            :disabled="isPending || (art === 'vorhanden' && !buchungId)"
          >
            <CheckIcon class="size-5" />
            <span
              >{{ art === 'vorhanden' ? 'Zuordnen' : 'Buchen' }}{{ eingang.length > 1 ? ' und nächster Beleg' : '' }}</span
            >
          </Button>
        </div>
      </div>
    </ValidateForm>
  </div>
</template>
