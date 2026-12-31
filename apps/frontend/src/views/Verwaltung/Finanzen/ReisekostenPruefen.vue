<script setup lang="ts">
import { dayjs, formatCent, formatDate } from '@codeanker/helpers'
import {
  ArrowDownTrayIcon,
  ArrowUturnLeftIcon,
  CheckCircleIcon,
  CheckIcon,
  ExclamationTriangleIcon,
  MagnifyingGlassPlusIcon,
} from '@heroicons/vue/24/outline'
import { useQuery } from '@tanstack/vue-query'
import { computed, ref, watch, watchEffect } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import { apiClient } from '@/api'
import BasicSelect from '@/components/BasicInputs/BasicSelect.vue'
import BasicTextArea from '@/components/BasicInputs/BasicTextArea.vue'
import GeldFeld from '@/components/BasicInputs/GeldFeld.vue'
import { abrechnungStaende } from '@/components/Reisekosten/staende'
import StreckenKarte from '@/components/Reisekosten/StreckenKarte.vue'
import StreckenOrte from '@/components/Reisekosten/StreckenOrte.vue'
import Badge from '@/components/UIComponents/Badge.vue'
import Button from '@/components/UIComponents/Button.vue'
import Card from '@/components/UIComponents/Card.vue'
import Hinweis from '@/components/UIComponents/Hinweis.vue'
import Loading from '@/components/UIComponents/Loading.vue'
import MengenTabelle from '@/components/UIComponents/MengenTabelle.vue'
import PageHeader from '@/components/UIComponents/PageHeader.vue'
import UserLogo from '@/components/UIComponents/UserLogo.vue'
import { useRouteTitle } from '@/composables/useRouteTitle'
import { useSpeichern } from '@/composables/useSpeichern'
import BelegBild from '@/components/Belege/BelegBild.vue'
import PostenBalken from './PostenBalken.vue'
import { postenOptionen, useFinanzen } from './useFinanzen'

const route = useRoute()
const router = useRouter()
const id = computed(() => String(route.params.reisekostenId))
const { data: abrechnung } = useQuery({
  queryKey: ['finanzen', 'reisekosten', 'get', id],
  queryFn: () => apiClient.reisekosten.get.query({ id: id.value }),
  enabled: computed(() => !!route.params.reisekostenId),
  meta: { seite: true },
})
const { data: finanzen } = useFinanzen('get')
const { setTitle } = useRouteTitle()
watchEffect(() => setTitle(abrechnung.value?.stand === 'EINGEREICHT' ? 'Reisekosten prüfen' : 'Reisekosten'))

const name = computed(() => (abrechnung.value ? `${abrechnung.value.person.firstname} ${abrechnung.value.person.lastname}` : 'Reisekosten'))
const bahn = computed(() => abrechnung.value?.art === 'BAHN')
const offen = computed(() => abrechnung.value?.stand === 'EINGEREICHT' && abrechnung.value.freigebbar)
/** Freigegebenes lässt sich zurückholen, solange es nicht ausgezahlt ist */
const zurueckholbar = computed(() => abrechnung.value?.stand === 'FREIGEGEBEN' && abrechnung.value.freigebbar)

type Fahrt = NonNullable<typeof abrechnung.value>['fahrten'][number]
const ort = (fahrt: Fahrt, stelle: 0 | -1) => fahrt.orte.at(stelle)?.ort || fahrt.orte.at(stelle)?.text || '?'
/** Verschiedene Strecken stehen einmal auf der Karte, auch wenn sie mehrfach gefahren wurden */
const strecken = computed(() => {
  const je = new Map((abrechnung.value?.fahrten ?? []).map((fahrt) => [fahrt.orte.map(({ text }) => text).join('|'), fahrt]))
  return Array.from(je.values())
})
/** Hin- und Rückfahrt je in einer Zeile */
const wege = computed(() =>
  (abrechnung.value?.fahrten ?? []).flatMap((fahrt) => {
    const satz = fahrt.rechnung.length === 1 ? fahrt.rechnung[0]!.satz : null
    const richtungen = Number(!!fahrt.hinAm) + Number(!!fahrt.rueckAm)
    const zeile = { km: fahrt.km, satz, betrag: Math.round(fahrt.betrag / Math.max(richtungen, 1)) }
    return [
      ...(fahrt.hinAm
        ? [{ ...zeile, key: `${fahrt.id}h`, datum: fahrt.hinAm, strecke: `${ort(fahrt, 0)} nach ${ort(fahrt, -1)}`, zweck: fahrt.hinZweck ?? 'Hinfahrt' }]
        : []),
      ...(fahrt.rueckAm
        ? [
            {
              ...zeile,
              // Ein halber Cent darf nicht verloren gehen
              betrag: fahrt.hinAm ? fahrt.betrag - zeile.betrag : zeile.betrag,
              key: `${fahrt.id}r`,
              datum: fahrt.rueckAm,
              strecke: `${ort(fahrt, -1)} nach ${ort(fahrt, 0)}`,
              zweck: fahrt.rueckZweck ?? 'Rückfahrt',
            },
          ]
        : []),
    ]
  })
)
const kilometer = computed(() => wege.value.reduce((n, { km }) => n + (km ?? 0), 0))
const streckentext = (fahrt: Fahrt) => {
  if (fahrt.kmBerechnet === null) return `${fahrt.km ?? '–'} km, von Hand eingetragen.`
  const richtungen = Number(!!fahrt.hinAm) + Number(!!fahrt.rueckAm)
  const beide = richtungen === 2 ? ` Hin und zurück ${fahrt.kmBerechnet * 2} km.` : ''
  return `${fahrt.kmBerechnet} km, automatisch berechnet.${beide}`
}

const betrag = ref<number | null>(null)
const postenId = ref('')
const nachricht = ref('')
const vergroessert = ref<string>()
watch(
  abrechnung,
  (neu, alt) => {
    if (!neu || neu.id === alt?.id) return
    betrag.value = neu.betrag
    postenId.value = neu.buchung?.posten?.id ?? ''
    nachricht.value = ''
  },
  { immediate: true }
)
const posten = computed(() => finanzen.value?.bereiche.flatMap((bereich) => bereich.posten).find((eintrag) => eintrag.id === postenId.value))
const gebucht = computed(() => (posten.value?.istAusgaben ?? 0) + (offen.value ? (betrag.value ?? 0) : 0))

const { data: konto, mutate: zeigeIban, isPending: laedtIban } = useSpeichern(
  () => apiClient.finanzen.iban.mutate({ id: abrechnung.value!.buchung!.id }),
  { laedt: [], fehler: 'Die Kontonummer konnte nicht geladen werden.' }
)
const zurListe = () => router.push({ name: 'Finanzen Reisekosten', params: { veranstaltungId: route.params.veranstaltungId } })
const { mutate: freigeben, isPending: gibtFrei } = useSpeichern(
  () =>
    apiClient.reisekosten.freigeben.mutate({
      id: id.value,
      postenId: postenId.value,
      betrag: bahn.value ? (betrag.value ?? 0) : undefined,
      nachricht: nachricht.value,
    }),
  { laedt: [['finanzen']], erfolg: 'Reisekosten freigegeben', fehler: 'Die Abrechnung konnte nicht freigegeben werden.', danach: zurListe }
)
const nachrichtFehlt = ref(false)
const { mutate: weiseZurueck, isPending: weistZurueck } = useSpeichern(
  (stand: 'ZURUECKGEGEBEN' | 'ABGELEHNT') => apiClient.reisekosten.zurueckweisen.mutate({ id: id.value, stand, nachricht: nachricht.value }),
  {
    laedt: [['finanzen']],
    erfolg: (_, stand) => (stand === 'ABGELEHNT' ? 'Reisekosten abgelehnt' : 'Zum Ändern zurückgegeben'),
    fehler: 'Die Abrechnung konnte nicht zurückgegeben werden.',
    danach: zurListe,
  }
)
/** Ohne Grund weiß die Person nicht, was sie ändern soll */
function zurueckweisen(stand: 'ZURUECKGEGEBEN' | 'ABGELEHNT') {
  nachrichtFehlt.value = nachricht.value.trim() === ''
  if (nachrichtFehlt.value) document.getElementById('nachricht')?.querySelector('textarea')?.focus()
  else weiseZurueck(stand)
}
const arbeitet = computed(() => gibtFrei.value || weistZurueck.value)
</script>

<template>
  <div>
    <PageHeader
      :title="name"
      :description="abrechnung && `${bahn ? 'Bahn und Bus zu' : 'Fahrten zu'} „${abrechnung.veranstaltung.name}“`"
    >
      <template
        v-if="abrechnung"
        #badge
      >
        <Badge v-bind="abrechnungStaende[abrechnung.stand]" />
      </template>
      <template v-if="offen || zurueckholbar">
        <Button
          color="danger-outline"
          :disabled="arbeitet"
          @click="zurueckweisen('ABGELEHNT')"
          >Ablehnen</Button
        >
        <Button
          color="outline"
          class="flex items-center"
          :disabled="arbeitet"
          @click="zurueckweisen('ZURUECKGEGEBEN')"
        >
          <ArrowUturnLeftIcon class="size-5" />
          <span>Zurückgeben</span>
        </Button>
        <Button
          v-if="offen"
          class="flex items-center"
          :disabled="arbeitet || !postenId || (bahn && !betrag)"
          @click="freigeben()"
        >
          <CheckIcon class="size-5" />
          <span>Freigeben</span>
        </Button>
      </template>
    </PageHeader>
    <Loading v-if="!abrechnung" />
    <div
      v-else
      class="grid grid-cols-1 items-start gap-5 xl:grid-cols-detail"
    >
      <div class="flex min-w-0 flex-col gap-5">
        <Hinweis
          v-if="abrechnung.eigene && offen"
          art="warnung"
          >Das ist deine eigene Abrechnung. Lass sie besser von jemand anderem prüfen.</Hinweis
        >
        <Hinweis
          v-if="abrechnung.nachricht"
          art="warnung"
          ><strong class="font-semibold">Nachricht an {{ abrechnung.person.firstname }}:</strong> {{ abrechnung.nachricht }}</Hinweis
        >
        <template v-if="bahn">
          <Card
            v-for="fahrt in abrechnung.fahrten"
            :key="fahrt.id"
            title="Bahnbeleg"
            :description="`${ort(fahrt, 0)} nach ${ort(fahrt, -1)}${fahrt.hinAm && fahrt.rueckAm ? ' und zurück' : ''}, ${formatDate((fahrt.hinAm ?? fahrt.rueckAm)!)}`"
          >
            <template v-if="fahrt.beleg">
              <BelegBild
                :datei="fahrt.beleg"
                :gross="vergroessert === fahrt.id"
                class="h-[320px] rounded-xl"
              />
              <div class="mt-4 flex flex-wrap gap-2">
                <Button
                  v-if="!fahrt.beleg.pdf"
                  color="outline"
                  class="flex items-center"
                  :aria-pressed="vergroessert === fahrt.id"
                  @click="vergroessert = vergroessert === fahrt.id ? undefined : fahrt.id"
                >
                  <MagnifyingGlassPlusIcon class="size-5" />
                  <span>{{ vergroessert === fahrt.id ? 'Verkleinern' : 'Vergrößern' }}</span>
                </Button>
                <Button
                  v-if="fahrt.beleg.url"
                  color="outline"
                  class="flex items-center"
                  :href="fahrt.beleg.url"
                >
                  <ArrowDownTrayIcon class="size-5" />
                  <span>Original laden</span>
                </Button>
              </div>
            </template>
            <p
              v-else
              class="mb-0"
            >
              Zu dieser Fahrt gibt es keinen Beleg.
            </p>
          </Card>
        </template>
        <template v-else>
          <Card
            v-for="fahrt in strecken"
            :key="fahrt.id"
            title="Strecke"
          >
            <StreckenOrte :orte="fahrt.orte" />
            <StreckenKarte
              v-if="fahrt.karte"
              :karte="fahrt.karte"
              :von="ort(fahrt, 0)"
              :nach="ort(fahrt, -1)"
              class="mt-3.5"
            />
            <p class="mb-0 mt-3.5 text-slate-600 dark:text-gray-400">{{ streckentext(fahrt) }}</p>
          </Card>
          <Card title="Fahrten">
            <MengenTabelle label="Fahrten">
              <thead>
                <tr>
                  <th scope="col" class="nur-breit">Datum</th>
                  <th scope="col">Strecke</th>
                  <th
                    v-for="spalte in ['Kilometer', 'je km', 'Betrag']"
                    :key="spalte"
                    scope="col"
                    class="!text-right"
                    :class="{ 'nur-breit': spalte === 'je km' }"
                  >
                    {{ spalte }}
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="(weg, i) in wege"
                  :key="weg.key"
                  :class="{ hinterlegt: i % 2 === 1 }"
                >
                  <td class="nur-breit">{{ formatDate(weg.datum) }}</td>
                  <th scope="row">
                    <span class="font-medium">{{ weg.strecke }}</span>
                    <span class="block text-sm text-slate-600 dark:text-gray-400"><span class="nur-schmal">{{ formatDate(weg.datum) }}, </span>{{ weg.zweck }}</span>
                  </th>
                  <td class="whitespace-nowrap !text-right">{{ weg.km ?? '–' }} km</td>
                  <td class="nur-breit whitespace-nowrap !text-right">{{ weg.satz === null ? 'Staffel' : formatCent(weg.satz) }}</td>
                  <td class="whitespace-nowrap !text-right">{{ formatCent(weg.betrag) }}</td>
                </tr>
              </tbody>
              <tfoot>
                <tr class="summe hinterlegt">
                  <th scope="row">Zusammen</th>
                  <td class="nur-breit" />
                  <td class="whitespace-nowrap !text-right">{{ kilometer }} km</td>
                  <td class="nur-breit" />
                  <td class="whitespace-nowrap !text-right">{{ formatCent(abrechnung.betrag) }}</td>
                </tr>
              </tfoot>
            </MengenTabelle>
          </Card>
        </template>
        <Card title="Abgleich mit den Regeln">
          <ul class="mb-0 list-none pl-0">
            <li
              v-for="{ ok, titel, text } in abrechnung.abgleich"
              :key="titel"
              class="flex gap-3 border-t border-gray-200 py-2.5 last:pb-0 dark:border-gray-700"
            >
              <component
                :is="ok ? CheckCircleIcon : ExclamationTriangleIcon"
                class="size-5 shrink-0"
                :class="ok ? 'text-primary-700 dark:text-primary-400' : 'text-orange-800 dark:text-yellow-300'"
                :aria-label="ok ? 'In Ordnung' : 'Bitte ansehen'"
              />
              <span class="min-w-0">
                <span class="block font-medium">{{ titel }}</span>
                <span class="block text-sm text-slate-600 dark:text-gray-400">{{ text }}</span>
              </span>
            </li>
          </ul>
        </Card>
      </div>

      <div class="flex min-w-0 flex-col gap-5">
        <Card title="Erstattung">
          <div class="mb-3.5 flex items-center gap-3">
            <UserLogo
              v-bind="abrechnung.person"
              :person-id="abrechnung.person.id"
              css-classes="size-10"
            />
            <span>
              <span class="block font-medium">{{ name }}</span>
              <span class="block text-sm text-slate-600 dark:text-gray-400">{{ abrechnung.person.aufgabe ?? 'Crew' }}</span>
            </span>
          </div>
          <GeldFeld
            v-if="bahn && offen"
            v-model="betrag"
            label="Betrag"
            required
            class="mb-3.5"
          />
          <dl class="mb-0 [&>div]:grid [&>div]:grid-cols-[2fr_3fr] [&>div]:gap-3 [&>div]:rounded-lg [&>div]:px-3 [&>div]:py-2.5 [&_dd]:mb-0 [&_dt]:font-medium">
            <div
              v-if="!(bahn && offen)"
              class="bg-slate-50 dark:bg-slate-800"
            >
              <dt>Betrag</dt>
              <dd class="font-semibold">{{ formatCent(abrechnung.betrag) }}</dd>
            </div>
            <div>
              <dt>IBAN</dt>
              <dd class="break-all">
                <template v-if="konto?.iban">{{ konto.iban.replace(/(.{4})(?=.)/g, '$1 ') }}</template>
                <button
                  v-else-if="abrechnung.buchung?.hatIban && abrechnung.freigebbar"
                  type="button"
                  class="font-medium text-primary-700 underline dark:text-primary-400"
                  :disabled="laedtIban"
                  @click="zeigeIban()"
                >
                  Anzeigen
                </button>
                <template v-else>{{ abrechnung.buchung?.hatIban ? 'hinterlegt' : '–' }}</template>
              </dd>
            </div>
            <div
              v-if="abrechnung.eingereichtAm"
              class="bg-slate-50 dark:bg-slate-800"
            >
              <dt>Eingereicht</dt>
              <dd>{{ dayjs(abrechnung.eingereichtAm).format('D. MMMM YYYY') }}</dd>
            </div>
            <div v-if="abrechnung.geprueftAm">
              <dt>Geprüft</dt>
              <dd>{{ [dayjs(abrechnung.geprueftAm).format('D. MMMM YYYY'), abrechnung.geprueftVon].filter(Boolean).join(', ') }}</dd>
            </div>
          </dl>
        </Card>
        <Card
          v-if="abrechnung.buchung"
          title="Buchung"
          :description="offen ? 'Wird mit der Freigabe im Ist gebucht.' : undefined"
        >
          <BasicSelect
            v-if="offen"
            v-model="postenId"
            label="Posten"
            breite="lang"
            :options="postenOptionen(finanzen?.bereiche)"
            class="mb-3.5"
          />
          <PostenBalken
            v-if="posten"
            :name="offen ? 'Mit dieser Abrechnung' : posten.name"
            :gebucht="gebucht"
            :plan="posten.planAusgaben"
          />
        </Card>
        <div
          v-if="offen || zurueckholbar"
          id="nachricht"
        >
          <BasicTextArea
            v-model="nachricht"
            :label="`Nachricht an ${name}`"
            placeholder="Nur nötig, wenn etwas fehlt"
            :maxlength="1000"
          />
          <p
            v-if="nachrichtFehlt && nachricht.trim() === ''"
            class="mb-0 mt-1.5 text-red-700 dark:text-red-400"
            role="alert"
          >
            Schreib dazu, was fehlt oder warum du ablehnst.
          </p>
        </div>
      </div>
    </div>
  </div>
</template>
