<script setup lang="ts">
import { rechneKalkulation, rechneSchlafplatz } from '@codeanker/api'
import { formatCent } from '@codeanker/helpers'
import { ValidateForm } from '@codeanker/validation'
import { CheckIcon, ChevronDownIcon, DocumentDuplicateIcon, EllipsisVerticalIcon, PlusIcon } from '@heroicons/vue/24/outline'
import { computed, ref } from 'vue'

import { apiClient } from '@/api'
import BasicInputNumber from '@/components/BasicInputs/BasicInputNumber.vue'
import BetragFeld from '@/components/BasicInputs/BetragFeld.vue'
import GeldFeld from '@/components/BasicInputs/GeldFeld.vue'
import ZahlFeld from '@/components/BasicInputs/ZahlFeld.vue'
import ActionMenu from '@/components/UIComponents/ActionMenu.vue'
import Button from '@/components/UIComponents/Button.vue'
import Card from '@/components/UIComponents/Card.vue'
import ConfirmDialog from '@/components/UIComponents/ConfirmDialog.vue'
import ExportKnopf from '@/components/UIComponents/ExportKnopf.vue'
import Loading from '@/components/UIComponents/Loading.vue'
import MengenTabelle from '@/components/UIComponents/MengenTabelle.vue'
import SaveBar from '@/components/UIComponents/SaveBar.vue'
import { useFormDraft } from '@/composables/useFormDraft'
import { useSpeichern } from '@/composables/useSpeichern'
import { exportLink } from '@/helpers/exportLink'
import FinanzenRahmen from './FinanzenRahmen.vue'
import PostenDialog from './PostenDialog.vue'
import SummenListe from './SummenListe.vue'
import { farbe, ganz, useFinanzen, useFinanzrechte, type Posten } from './useFinanzen'

const { veranstaltungId, darfHier, bearbeitbar } = useFinanzrechte()
const { data: finanzen } = useFinanzen('get')

const finanzplan = computed(() => finanzen.value?.finanzplan ?? undefined)
const { form, dirty, reset } = useFormDraft(finanzplan, ({ zahlende, helfende, naechte, beitrag, zuschuss, schlafplaetze }) => ({
  zahlende,
  helfende,
  naechte,
  beitrag: beitrag as number | null,
  zuschuss: zuschuss as number | null,
  schlafplaetze: schlafplaetze.map((platz) => ({ ...platz, id: platz.id as string | undefined })),
}))
/** Ein geleertes Feld zählt beim Rechnen als 0 */
const grundlage = computed(() => ({
  zahlende: form.value?.zahlende ?? 0,
  helfende: form.value?.helfende ?? 0,
  naechte: form.value?.naechte ?? 0,
  beitrag: form.value?.beitrag ?? 0,
  zuschuss: form.value?.zuschuss ?? 0,
}))

const bereiche = computed(() =>
  (finanzen.value?.bereiche ?? []).map((bereich) => ({
    ...bereich,
    // Beiträge und Schlafplätze stehen schon oben
    posten: bereich.posten.filter(({ ausSchlafplatz, zweck }) => !ausSchlafplatz && zweck !== 'TEILNAHMEBEITRAEGE'),
  }))
)
const posten = computed(() => bereiche.value.flatMap((bereich) => bereich.posten))
const summe = (liste: Posten[], feld: 'kalkAusgaben' | 'kalkEinnahmen') => liste.reduce((n, eintrag) => n + eintrag[feld], 0)
const jePerson = (liste: Posten[]) => {
  const { zahlende } = grundlage.value
  return zahlende > 0 ? Math.round((summe(liste, 'kalkEinnahmen') - summe(liste, 'kalkAusgaben')) / zahlende) : 0
}
const offen = ref<string[]>([])
const umschalten = (id: string) =>
  (offen.value = offen.value.includes(id) ? offen.value.filter((eintrag) => eintrag !== id) : [...offen.value, id])
/** Je Bereich eine Zeile, aufgeklappt mit seinen Posten. In „Unterkunft“ stehen sie einzeln, weil die Schlafplätze fehlen. */
const zeilen = computed(() =>
  bereiche.value
    .filter((bereich) => bereich.posten.some(({ kalkAusgaben, kalkEinnahmen, zweck }) => zweck === null || kalkAusgaben + kalkEinnahmen > 0))
    .flatMap((bereich): { id: string; name: string; bereich: string; liste: Posten[]; posten?: Posten; tief?: boolean }[] => {
      const einzeln = (tief: boolean) =>
        bereich.posten.map((eintrag) => ({ id: eintrag.id, name: eintrag.name, bereich: bereich.name, liste: [eintrag], posten: eintrag, tief }))
      if (bereich.name === 'Unterkunft') return einzeln(false)
      return [
        { id: bereich.id, name: bereich.name, bereich: bereich.name, liste: bereich.posten },
        ...(offen.value.includes(bereich.id) ? einzeln(true) : []),
      ]
    })
)

const schlafplaetze = computed(() =>
  (form.value?.schlafplaetze ?? []).map((platz) => ({ platz, ...rechneSchlafplatz(grundlage.value, platz) }))
)
const schlafen = computed(() => ({
  personen: schlafplaetze.value.reduce((n, { platz }) => n + platz.personen, 0),
  kosten: schlafplaetze.value.reduce((n, { kosten }) => n + kosten, 0),
  beitraege: schlafplaetze.value.reduce((n, { beitraege }) => n + beitraege, 0),
}))
const zahlendePlaetze = computed(() =>
  (form.value?.schlafplaetze ?? []).filter(({ zahlend }) => zahlend).reduce((n, { personen }) => n + personen, 0)
)

const kalkulation = computed(() => rechneKalkulation(grundlage.value, form.value?.schlafplaetze ?? [], posten.value))
const euro = (cent: number) => formatCent(cent, { ganz: cent % 100 === 0 })
const waere = computed(() => {
  const { zahlende, beitrag, zuschuss } = grundlage.value
  const personen = Array.from(new Set([-50, 0, 50].map((n) => Math.max(0, zahlende + n))))
  const beitraege = Array.from(new Set([-300, 0, 400].map((n) => Math.max(0, beitrag + n))))
  return {
    beitraege,
    zeilen: personen.map((anzahl) => ({
      anzahl,
      felder: beitraege.map((neu) => {
        const ergebnis = kalkulation.value.ergebnisBei(anzahl, neu)
        return { neu, ergebnis, reicht: ergebnis + zuschuss >= 0, heute: anzahl === zahlende && neu === beitrag }
      }),
    })),
  }
})

const laedt = [['finanzen']]
const { mutate: speichern, isPending } = useSpeichern(
  () => {
    const { schlafplaetze } = form.value!
    return apiClient.finanzen.kalkulationPatch.mutate({ veranstaltungId: veranstaltungId.value!, ...grundlage.value, schlafplaetze })
  },
  // Neue Zeilen haben erst nach dem Laden eine ID
  { laedt, erfolg: 'Kalkulation gespeichert', fehler: 'Die Kalkulation konnte nicht gespeichert werden.', danach: reset }
)
const { mutate: anlegen, isPending: legtAn } = useSpeichern(
  (ausVoriger: boolean) => apiClient.finanzen.anlegen.mutate({ veranstaltungId: veranstaltungId.value!, ausVoriger }),
  {
    laedt,
    erfolg: (_, ausVoriger) => (ausVoriger ? 'Kalkulation übernommen' : 'Kalkulation angelegt'),
    fehler: 'Die Kalkulation konnte nicht angelegt werden.',
    danach: reset,
  }
)
const { mutate: uebernehmen, isPending: uebernimmt } = useSpeichern(
  () => apiClient.finanzen.uebernehmen.mutate({ veranstaltungId: veranstaltungId.value! }),
  { laedt, erfolg: 'In den Plan übernommen', fehler: 'Der Plan konnte nicht gespeichert werden.' }
)
const { mutate: ausUnterbringung, isPending: sucht } = useSpeichern(
  () => apiClient.finanzen.schlafplaetzeVorschlag.query({ veranstaltungId: veranstaltungId.value! }),
  {
    laedt: [],
    erfolg: (vorschlag) => (vorschlag.length === 0 ? 'In der Unterbringung ist noch niemand verteilt.' : 'Personen übernommen, Preise bitte prüfen'),
    fehler: 'Die Unterbringung konnte nicht geladen werden.',
    danach: (vorschlag) => {
      if (vorschlag.length === 0 || !form.value) return
      const bisher = form.value.schlafplaetze
      form.value.schlafplaetze = vorschlag.map((platz) => {
        const alt = bisher.find(({ name }) => name === platz.name)
        return { ...platz, id: alt?.id, preisProNacht: alt?.preisProNacht ?? 0 }
      })
    },
  }
)

const neuerPlatz = () =>
  form.value?.schlafplaetze.push({ id: undefined, name: '', personen: 0, preisProNacht: 0, zahlend: true })
const blende = ref<{ posten?: Posten; bereich?: string }>()
const vorigesJahr = computed(() => finanzen.value?.vorige && new Date(finanzen.value.vorige.beginn).getFullYear())
</script>

<template>
  <FinanzenRahmen beschreibung="Vor der Ausschreibung: Was kostet die Veranstaltung und welcher Beitrag ist nötig?">
    <template
      v-if="finanzplan"
      #aktionen
    >
      <ConfirmDialog
        v-if="finanzen?.vorige && bearbeitbar"
        title="Kalkulation ersetzen?"
        :description="`Grundlage, Schlafplätze und Posten kommen aus „${finanzen.vorige.name}“. Was hier steht, wird überschrieben. Der Plan bleibt, wie er ist.`"
        action="Übernehmen"
        color="primary"
        @confirm="anlegen(true)"
      >
        <Button
          color="secondary"
          class="flex items-center"
          :disabled="dirty || legtAn"
          :title="dirty ? 'Erst speichern' : undefined"
        >
          <DocumentDuplicateIcon class="size-5" />
          <span>Aus {{ vorigesJahr }} übernehmen</span>
        </Button>
      </ConfirmDialog>
      <ExportKnopf :href="exportLink('sheet/finanzplan', { veranstaltungId })" />
    </template>

    <Loading v-if="!finanzen" />
    <Card
      v-else-if="!finanzplan"
      title="Noch keine Kalkulation"
      class="max-w-2xl"
    >
      <p>Du trägst Personen, Übernachtung und Kosten ein und siehst, welcher Beitrag die Ausgaben deckt.</p>
      <div
        v-if="bearbeitbar"
        class="flex flex-wrap gap-2"
      >
        <Button
          class="flex items-center"
          :disabled="legtAn"
          @click="anlegen(false)"
        >
          <PlusIcon class="size-5" />
          <span>Kalkulation anlegen</span>
        </Button>
        <Button
          v-if="finanzen.vorige"
          color="secondary"
          class="flex items-center"
          :disabled="legtAn"
          @click="anlegen(true)"
        >
          <DocumentDuplicateIcon class="size-5" />
          <span>Aus {{ vorigesJahr }} übernehmen</span>
        </Button>
      </div>
    </Card>
    <ValidateForm
      v-else-if="form"
      @submit="speichern()"
    >
      <div class="grid grid-cols-1 items-start gap-5 xl:grid-cols-detail">
        <fieldset
          class="flex min-w-0 flex-col gap-5"
          :disabled="!bearbeitbar"
        >
          <Card title="Grundlage">
            <div class="felder-zeile">
              <BasicInputNumber
                v-model="form.zahlende"
                label="Zahlende Teilnehmende"
                breite="betrag"
                :min="0"
              />
              <BasicInputNumber
                v-model="form.helfende"
                label="Helfende ohne Beitrag"
                breite="betrag"
                :min="0"
              />
              <BasicInputNumber
                v-model="form.naechte"
                label="Nächte"
                :min="0"
              />
              <GeldFeld
                v-model="form.beitrag"
                label="Beitrag je Person"
              />
              <GeldFeld
                v-model="form.zuschuss"
                label="Zuschuss im Haushalt"
              />
            </div>
          </Card>

          <Card title="Schlafplätze">
            <template #aside>
              <Button
                v-if="bearbeitbar"
                color="secondary"
                class="flex items-center"
                klein
                :disabled="sucht"
                @click="ausUnterbringung()"
              >
                <DocumentDuplicateIcon class="size-5" />
                <span>Aus der Unterbringung übernehmen</span>
              </Button>
            </template>
            <MengenTabelle label="Schlafplätze">
              <thead>
                <tr>
                  <th scope="col">Unterkunft</th>
                  <th
                    v-for="name in ['Personen', 'Preis je Nacht', 'Kosten', 'Beiträge', 'Differenz']"
                    :key="name"
                    scope="col"
                    class="!text-right md:whitespace-nowrap"
                    :class="{ 'nur-breit': !['Personen', 'Preis je Nacht'].includes(name) }"
                  >
                    {{ name }}
                  </th>
                  <th
                    v-if="bearbeitbar"
                    scope="col"
                    class="w-8"
                  >
                    <span class="sr-only">Aktionen</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="({ platz, kosten, beitraege }, i) in schlafplaetze"
                  :key="i"
                  class="[&>*]:!py-2"
                  :class="{ hinterlegt: i % 2 === 1 }"
                >
                  <td>
                    <input
                      v-model="platz.name"
                      type="text"
                      class="!h-8 md:min-w-36 !rounded-md !border-transparent !bg-transparent !px-1.5 !py-0 !-ml-1.5 !text-base hover:!border-slate-300 focus:!border-primary-700"
                      :aria-label="`Name der ${i + 1}. Unterkunft`"
                      placeholder="Name der Unterkunft"
                      maxlength="100"
                      required
                    />
                  </td>
                  <td class="!text-right">
                    <ZahlFeld
                      v-model="platz.personen"
                      :label="`Personen in ${platz.name}`"
                      :max="100000"
                      breite="!w-[78px]"
                      sofort
                    />
                  </td>
                  <td class="!text-right">
                    <BetragFeld
                      v-model="platz.preisProNacht"
                      :label="`Preis je Nacht für ${platz.name}`"
                      sofort
                    />
                  </td>
                  <td class="nur-breit !text-right">{{ ganz(kosten) }}</td>
                  <td
                    class="nur-breit !text-right"
                    :class="{ 'whitespace-nowrap text-slate-600 dark:text-gray-400': !platz.zahlend }"
                  >
                    {{ platz.zahlend ? ganz(beitraege) : 'kein Beitrag' }}
                  </td>
                  <td
                    class="nur-breit !text-right !font-medium"
                    :class="farbe(beitraege - kosten)"
                  >
                    {{ ganz(beitraege - kosten, true) }}
                  </td>
                  <td
                    v-if="bearbeitbar"
                    class="!px-0 !text-right"
                  >
                    <ActionMenu
                      :items="[
                        { name: platz.zahlend ? 'Ohne Beitrag rechnen' : 'Mit Beitrag rechnen', onSelect: () => (platz.zahlend = !platz.zahlend) },
                        { name: 'Löschen', danger: true, onSelect: () => form!.schlafplaetze.splice(i, 1) },
                      ]"
                    >
                      <button
                        type="button"
                        class="rounded p-1 text-slate-600 hover:text-primary-700 dark:text-gray-400"
                        :aria-label="`Aktionen für ${platz.name || 'die neue Zeile'}`"
                      >
                        <EllipsisVerticalIcon class="size-5" />
                      </button>
                    </ActionMenu>
                  </td>
                </tr>
              </tbody>
              <tfoot>
                <tr class="summe hinterlegt">
                  <th scope="row">Zusammen</th>
                  <td class="!text-right">{{ schlafen.personen }}</td>
                  <td />
                  <td class="nur-breit !text-right">{{ ganz(schlafen.kosten) }}</td>
                  <td class="nur-breit !text-right">{{ ganz(schlafen.beitraege) }}</td>
                  <td
                    class="nur-breit !text-right"
                    :class="farbe(schlafen.beitraege - schlafen.kosten)"
                  >
                    {{ ganz(schlafen.beitraege - schlafen.kosten, true) }}
                  </td>
                  <td v-if="bearbeitbar" />
                </tr>
              </tfoot>
            </MengenTabelle>
            <button
              v-if="bearbeitbar"
              type="button"
              class="mt-3 font-medium text-primary-700 underline dark:text-primary-400"
              @click="neuerPlatz"
            >
              Unterkunft hinzufügen
            </button>
            <p
              v-if="schlafplaetze.length > 0 && zahlendePlaetze !== grundlage.zahlende"
              class="mb-0 mt-3 text-orange-800 dark:text-yellow-300"
              role="status"
            >
              Verteilt sind {{ zahlendePlaetze }} von {{ grundlage.zahlende }} zahlenden Personen.
            </p>
          </Card>

          <Card title="Weitere Kosten und Einnahmen">
            <template #aside>
              <Button
                v-if="bearbeitbar"
                color="secondary"
                class="flex items-center"
                klein
                @click="blende = {}"
              >
                <PlusIcon class="size-5" />
                <span>Posten hinzufügen</span>
              </Button>
            </template>
            <MengenTabelle label="Weitere Kosten und Einnahmen">
              <thead>
                <tr>
                  <th scope="col">Bereich</th>
                  <th
                    v-for="name in ['Ausgaben', 'Einnahmen', 'je Teilnehmende']"
                    :key="name"
                    scope="col"
                    class="!text-right"
                    :class="{ 'nur-breit': name === 'je Teilnehmende' }"
                  >
                    {{ name }}
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="(zeile, i) in zeilen"
                  :key="zeile.id"
                  class="[&>*]:!py-2"
                  :class="{ hinterlegt: i % 2 === 1 }"
                >
                  <th scope="row">
                    <button
                      v-if="!zeile.posten"
                      type="button"
                      class="flex items-center gap-1.5 text-left font-medium text-primary-700 underline dark:text-primary-400"
                      :aria-expanded="offen.includes(zeile.id)"
                      @click="umschalten(zeile.id)"
                    >
                      {{ zeile.name }}
                      <ChevronDownIcon
                        class="size-4 transition-transform"
                        :class="{ 'rotate-180': offen.includes(zeile.id) }"
                        aria-hidden="true"
                      />
                    </button>
                    <button
                      v-else-if="bearbeitbar"
                      type="button"
                      class="text-left text-primary-700 underline dark:text-primary-400"
                      :class="zeile.tief ? 'pl-5' : 'font-medium'"
                      @click="blende = { posten: zeile.posten, bereich: zeile.bereich }"
                    >
                      {{ zeile.name }}
                    </button>
                    <span
                      v-else
                      :class="{ 'pl-5': zeile.tief }"
                      >{{ zeile.name }}</span
                    >
                  </th>
                  <td class="!text-right">{{ ganz(summe(zeile.liste, 'kalkAusgaben')) }}</td>
                  <td class="!text-right">{{ ganz(summe(zeile.liste, 'kalkEinnahmen')) }}</td>
                  <td class="nur-breit !text-right">{{ formatCent(jePerson(zeile.liste)) }}</td>
                </tr>
              </tbody>
              <tfoot>
                <tr class="summe hinterlegt">
                  <th scope="row">Zusammen</th>
                  <td class="!text-right">{{ ganz(summe(posten, 'kalkAusgaben')) }}</td>
                  <td class="!text-right">{{ ganz(summe(posten, 'kalkEinnahmen')) }}</td>
                  <td class="nur-breit !text-right">{{ formatCent(jePerson(posten)) }}</td>
                </tr>
              </tfoot>
            </MengenTabelle>
          </Card>
        </fieldset>

        <div class="flex min-w-0 flex-col gap-5">
          <Card title="Ergebnis">
            <p class="mb-0 text-slate-600 dark:text-gray-400">
              Mit {{ euro(grundlage.beitrag) }} Beitrag und {{ grundlage.zahlende }} Teilnehmenden
            </p>
            <p
              class="mb-4 text-3xl font-bold"
              aria-live="polite"
            >
              {{ formatCent(kalkulation.ergebnis, { ganz: true }) }}
            </p>
            <SummenListe
              :zeilen="[
                { name: 'Einnahmen', wert: formatCent(kalkulation.einnahmen, { ganz: true }) },
                { name: 'Ausgaben', wert: formatCent(kalkulation.ausgaben, { ganz: true }) },
                { name: 'Zuschuss im Haushalt', wert: formatCent(grundlage.zuschuss, { ganz: true }) },
                kalkulation.zuschussUebrig < 0
                  ? { name: 'Es fehlen', wert: formatCent(-kalkulation.zuschussUebrig, { ganz: true }), farbe: 'schlecht' }
                  : { name: 'Vom Zuschuss übrig', wert: formatCent(kalkulation.zuschussUebrig, { ganz: true }), farbe: 'gut' },
              ]"
            />
            <ConfirmDialog
              v-if="darfHier('finanzen.kalkulation')"
              title="In den Plan übernehmen?"
              description="Die Werte der Kalkulation stehen danach als Plan in „Plan und Ist“. Ein früherer Plan wird überschrieben, Buchungen bleiben."
              action="Übernehmen"
              color="primary"
              @confirm="uebernehmen()"
            >
              <Button
                class="mt-4 flex items-center"
                full
                :disabled="dirty || uebernimmt"
                :title="dirty ? 'Erst speichern' : undefined"
              >
                <CheckIcon class="size-5" />
                <span>In den Plan übernehmen</span>
              </Button>
            </ConfirmDialog>
          </Card>
          <Card
            title="Beitrag je Person"
            description="Andere Einnahmen sind schon abgezogen."
          >
            <SummenListe
              :zeilen="[
                { name: 'Kosten je Person', wert: formatCent(kalkulation.kostenJePerson) },
                { name: 'Beitrag mit vollem Zuschuss', wert: formatCent(kalkulation.beitragMitZuschuss) },
                { name: 'Beitrag heute', wert: formatCent(grundlage.beitrag) },
              ]"
            />
          </Card>
          <Card
            title="Was wäre, wenn"
            description="Ergebnis je Beitrag und Zahl der Teilnehmenden"
          >
            <table class="w-full text-sm tabular-nums">
              <thead>
                <tr class="border-b-2 border-slate-300 dark:border-gray-700">
                  <th
                    scope="col"
                    class="py-2 pr-1 text-left font-semibold"
                  >
                    Personen
                  </th>
                  <th
                    v-for="beitrag in waere.beitraege"
                    :key="beitrag"
                    scope="col"
                    class="px-1 py-2 text-right font-semibold"
                  >
                    {{ euro(beitrag) }}
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="{ anzahl, felder } in waere.zeilen"
                  :key="anzahl"
                  class="border-b border-gray-200 last:border-0 dark:border-gray-700"
                >
                  <th
                    scope="row"
                    class="py-2.5 pr-1 text-left font-semibold"
                  >
                    {{ anzahl }}
                  </th>
                  <td
                    v-for="{ neu, ergebnis, reicht, heute } in felder"
                    :key="neu"
                    class="whitespace-nowrap px-1 py-2.5 text-right"
                    :class="{
                      'text-red-700 dark:text-red-400': !reicht,
                      'bg-primary-100 font-semibold dark:bg-primary-950': heute,
                    }"
                  >
                    {{ formatCent(ergebnis, { ganz: true }) }}
                    <span
                      v-if="!reicht"
                      class="sr-only"
                      >, der Zuschuss reicht nicht</span
                    >
                  </td>
                </tr>
              </tbody>
            </table>
            <p class="mb-0 mt-3 text-slate-600 dark:text-gray-400">Rot: Der Zuschuss reicht nicht.</p>
          </Card>
        </div>
      </div>
      <SaveBar
        :dirty="dirty"
        :saving="isPending"
        @discard="reset"
      />
    </ValidateForm>
    <PostenDialog
      v-if="blende && finanzen && veranstaltungId"
      :veranstaltung-id="veranstaltungId"
      :bereiche="finanzen.bereiche"
      :bereich="blende.bereich"
      :posten="blende.posten"
      @close="blende = undefined"
    />
  </FinanzenRahmen>
</template>
