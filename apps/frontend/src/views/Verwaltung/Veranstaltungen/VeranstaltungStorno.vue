<script setup lang="ts">
import { DocumentDuplicateIcon, PlusIcon, TrashIcon } from '@heroicons/vue/24/outline'
import { useMutation, useQueryClient } from '@tanstack/vue-query'
import { computed, ref } from 'vue'
import { toast } from 'vue-sonner'

import { apiClient } from '@/api'
import BasicDatepicker from '@/components/BasicInputs/BasicDatepicker.vue'
import BasicSelect from '@/components/BasicInputs/BasicSelect.vue'
import BasicSwitch from '@/components/BasicInputs/BasicSwitch.vue'
import Button from '@/components/UIComponents/Button.vue'
import Card from '@/components/UIComponents/Card.vue'
import SaveBar from '@/components/UIComponents/SaveBar.vue'
import { useAktiveVeranstaltung } from '@/composables/useAktiveVeranstaltung'
import { useFormDraft } from '@/composables/useFormDraft'
import { errorMessage, useVeranstaltungPatch } from '@/composables/useVeranstaltungPatch'
import type { RouterInput } from '@codeanker/api'
import { dayjs, formatCent, formatDate, stornoBetrag, stornoWert, tageVorher } from '@codeanker/helpers'
import { ValidateForm } from '@codeanker/validation'

type Storno = RouterInput['veranstaltung']['stornoPatch']['data']

const { veranstaltung } = useAktiveVeranstaltung()
const queryClient = useQueryClient()

const { form, dirty, reset } = useFormDraft(
  veranstaltung,
  (v): Storno => ({
    stornoBezug: v.stornoBezug,
    stornoEinheit: v.stornoEinheit,
    stornoStufen: v.stornoStufen.map(({ tage, wert }) => ({ tage, wert })),
    stornoNachBeginn: v.stornoNachBeginn,
    stornoErsatzpersonFrei: v.stornoErsatzpersonFrei,
    stornoTshirtVoll: v.stornoTshirtVoll,
    stornoBegruendung: v.stornoBegruendung,
  })
)

const { mutate: save, isPending } = useMutation({
  mutationFn: () => {
    const data = form.value!
    return apiClient.veranstaltung.stornoPatch.mutate({
      id: veranstaltung.value!.id,
      data: { ...data, stornoStufen: sortiert.value.map(({ tage, wert }) => ({ tage, wert })) },
    })
  },
  onSuccess: async () => {
    // Der Server liefert die Stufen sortiert zurück, die Eingabe zieht nach
    form.value!.stornoStufen = sortiert.value.map(({ tage, wert }) => ({ tage, wert }))
    await queryClient.invalidateQueries({ queryKey: ['veranstaltung'] })
    toast.success('Storno-Regeln gespeichert')
  },
  onError: (error) => toast.error(errorMessage(error, 'Die Storno-Regeln konnten nicht gespeichert werden.')),
})

const beitrag = computed(() => veranstaltung.value?.teilnahmegebuehr ?? 0)
const prozent = computed(() => form.value?.stornoEinheit === 'PROZENT')
const bezugsTag = computed(() => {
  const v = veranstaltung.value
  return (form.value?.stornoBezug === 'MELDESCHLUSS' ? v?.meldeschluss : v?.beginn) ?? new Date()
})
const bezugsName = computed(() => (form.value?.stornoBezug === 'MELDESCHLUSS' ? 'Meldeschluss' : 'Beginn'))

const sortiert = computed(() => [...(form.value?.stornoStufen ?? [])].sort((a, b) => b.tage - a.tage))
const doppelt = computed(() => new Set(sortiert.value.map(({ tage }) => tage)).size !== sortiert.value.length)

const vorBezug = (tage: number, format = 'DD.MM.') => dayjs(bezugsTag.value).subtract(tage, 'day').format(format)
const betrag = (wert: number) => formatCent(stornoBetrag(beitrag.value, form.value!.stornoEinheit, wert))

/** Die nächsthöhere Stufe begrenzt den Zeitraum nach vorne */
function hoehereStufe(tage: number) {
  return sortiert.value.filter((stufe) => stufe.tage > tage).at(-1)
}

function zeitraum(tage: number): string {
  const hoeher = hoehereStufe(tage)
  return hoeher ? `${vorBezug(hoeher.tage - 1)} bis ${vorBezug(tage)}` : `bis ${vorBezug(tage)}`
}

function addStufe() {
  const kleinste = sortiert.value.at(-1)?.tage ?? 31
  const frei = [kleinste - 7, 1, kleinste + 7].find(
    (tage) => tage >= 1 && !sortiert.value.some((stufe) => stufe.tage === tage)
  )
  form.value?.stornoStufen.push({ tage: frei ?? (sortiert.value[0]?.tage ?? 0) + 1, wert: 0 })
}

// Cent stehen im Feld als Euro
const toFeld = (wert: number) => (prozent.value ? wert : wert / 100)
const fromFeld = (event: Event) => {
  const zahl = Number((event.target as HTMLInputElement).value)
  return Math.max(0, prozent.value ? Math.min(100, Math.round(zahl)) : Math.round(zahl * 100))
}

function setEinheit(einheit: Storno['stornoEinheit']) {
  if (!form.value || einheit === form.value.stornoEinheit) return
  // Werte umrechnen, damit aus 50 Prozent nicht 50 Cent werden
  const umrechnen = (wert: number) => {
    if (einheit === 'BETRAG') return stornoBetrag(beitrag.value, 'PROZENT', wert)
    return beitrag.value === 0 ? 0 : Math.min(100, Math.round((wert / beitrag.value) * 100))
  }
  form.value.stornoEinheit = einheit
  form.value.stornoStufen = form.value.stornoStufen.map(({ tage, wert }) => ({ tage, wert: umrechnen(wert) }))
  form.value.stornoNachBeginn = umrechnen(form.value.stornoNachBeginn)
}

const abgemeldetAm = ref(new Date())
const probe = computed(() => {
  const tage = tageVorher(bezugsTag.value, abgemeldetAm.value)
  const wert = stornoWert(form.value!, tage)
  const wann = tage > 0 ? `${tage} ${tage === 1 ? 'Tag' : 'Tage'} vorher` : `nach ${bezugsName.value}`
  return { text: prozent.value ? `${wann}, ${wert} %` : wann, betrag: betrag(wert) }
})

const hoehe = (wert: number) => (wert === 0 ? 'nichts' : prozent.value ? `${wert} %` : betrag(wert))
const text = computed(() => [
  ...sortiert.value.map(({ tage, wert }) => {
    const hoeher = hoehereStufe(tage)
    if (!hoeher) return `bis ${tage} ${tage === 1 ? 'Tag' : 'Tage'} vor ${bezugsName.value} ${hoehe(wert)}`
    const bis = hoeher.tage - 1
    const tageText = bis === tage ? `${tage}` : `${bis} bis ${tage}`
    return `${tageText} ${tage === 1 ? 'Tag' : 'Tage'} vorher ${hoehe(wert)}`
  }),
  `danach ${hoehe(form.value!.stornoNachBeginn)}${prozent.value ? ' des Beitrags' : ''}`,
])

const { mutate: patch, isPending: uebernimmt } = useVeranstaltungPatch()
function uebernehmen() {
  const v = veranstaltung.value!
  const einleitung = 'Bei einer Abmeldung berechnen wir:'
  const absatz = `<p>${einleitung}</p><ul>${text.value.map((zeile) => `<li><p>${zeile}</p></li>`).join('')}</ul>`
  // Eine früher übernommene Fassung wird ersetzt statt doppelt angehängt
  const alt = new RegExp(`<p>${einleitung}</p><ul>.*?</ul>`, 's')
  const vorher = v.teilnahmeBedingungenPublic ?? ''
  patch({
    id: v.id,
    data: { teilnahmeBedingungenPublic: alt.test(vorher) ? vorher.replace(alt, absatz) : vorher + absatz },
  })
}
</script>

<template>
  <ValidateForm
    v-if="form && veranstaltung"
    @submit="save()"
  >
    <div class="grid grid-cols-1 items-start gap-5 xl:grid-cols-detail">
      <div class="flex min-w-0 flex-col gap-5">
        <Card
          title="Staffel"
          description="Je nach Abmeldedatum gilt die passende Stufe."
        >
          <div class="mb-5 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <BasicSelect
              v-model="form.stornoBezug"
              label="Tage zählen ab"
              :options="[
                { value: 'BEGINN', label: `Beginn der Veranstaltung, ${formatDate(veranstaltung.beginn)}` },
                { value: 'MELDESCHLUSS', label: `Meldeschluss, ${formatDate(veranstaltung.meldeschluss)}` },
              ]"
            />
            <BasicSelect
              :model-value="form.stornoEinheit"
              label="Storno berechnen in"
              :options="[
                { value: 'PROZENT', label: 'Prozent vom Beitrag' },
                { value: 'BETRAG', label: 'Festen Beträgen' },
              ]"
              @update:model-value="(value) => setEinheit(value as Storno['stornoEinheit'])"
            />
          </div>

          <div class="overflow-x-auto">
            <table class="w-full">
              <thead class="max-md:sr-only">
                <tr class="border-b-2 border-gray-300 text-left dark:border-gray-700">
                  <th class="px-2.5 py-2.5 font-semibold">Abmeldung mindestens</th>
                  <th class="px-2.5 py-2.5 font-semibold">Zeitraum</th>
                  <th class="px-2.5 py-2.5 font-semibold">Storno</th>
                  <th class="px-2.5 py-2.5 text-right font-semibold">
                    Bei {{ formatCent(veranstaltung.teilnahmegebuehr, { ganz: veranstaltung.teilnahmegebuehr % 100 === 0 }) }} Beitrag
                  </th>
                  <th><span class="sr-only">Löschen</span></th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="(stufe, index) in form.stornoStufen"
                  :key="index"
                  class="even:bg-slate-50 max-md:grid max-md:grid-cols-[1fr_auto] max-md:items-center max-md:py-2 dark:even:bg-slate-800"
                >
                  <td class="px-2.5 py-2">
                    <span class="flex items-center gap-2">
                      <input
                        v-model.number="stufe.tage"
                        type="number"
                        min="1"
                        max="365"
                        required
                        class="w-16 shrink-0 border-gray-300 bg-white px-2 py-1.5 text-right dark:bg-dark-secondary"
                        :aria-label="`Stufe ${index + 1}: Tage vorher`"
                      />
                      {{ stufe.tage === 1 ? 'Tag vorher' : 'Tage vorher'
                      }}{{ hoehereStufe(stufe.tage) ? '' : ' oder mehr' }}
                    </span>
                  </td>
                  <td class="whitespace-nowrap px-2.5 py-2 max-md:text-right">{{ zeitraum(stufe.tage) }}</td>
                  <td class="px-2.5 py-2">
                    <span class="flex items-center gap-2">
                      <input
                        type="number"
                        min="0"
                        :max="prozent ? 100 : undefined"
                        :step="prozent ? 1 : 0.01"
                        required
                        :value="toFeld(stufe.wert)"
                        class="w-20 shrink-0 border-gray-300 bg-white px-2 py-1.5 text-right dark:bg-dark-secondary"
                        :aria-label="`Stufe ${index + 1}: Storno in ${prozent ? 'Prozent' : 'Euro'}`"
                        @change="stufe.wert = fromFeld($event)"
                      />
                      {{ prozent ? '%' : '€' }}
                    </span>
                  </td>
                  <td class="whitespace-nowrap px-2.5 py-2 text-right">{{ betrag(stufe.wert) }}</td>
                  <td class="px-2.5 py-2 text-right max-md:order-last max-md:col-span-2">
                    <button
                      type="button"
                      class="p-1 text-gray-600 hover:text-red-700 dark:text-gray-400 dark:hover:text-red-400"
                      :aria-label="`Stufe ${index + 1} löschen`"
                      @click="form.stornoStufen.splice(index, 1)"
                    >
                      <TrashIcon class="size-5" />
                    </button>
                  </td>
                </tr>
                <tr class="max-md:grid max-md:grid-cols-[1fr_auto] max-md:items-center max-md:py-2">
                  <th class="px-2.5 py-2 text-left font-semibold">Nach {{ bezugsName }}</th>
                  <td class="px-2.5 py-2">ab {{ vorBezug((sortiert.at(-1)?.tage ?? 1) - 1) }} oder nicht gekommen</td>
                  <td class="px-2.5 py-2">
                    <span class="flex items-center gap-2">
                      <input
                        type="number"
                        min="0"
                        :max="prozent ? 100 : undefined"
                        :step="prozent ? 1 : 0.01"
                        required
                        :value="toFeld(form.stornoNachBeginn)"
                        class="w-20 shrink-0 border-gray-300 bg-white px-2 py-1.5 text-right dark:bg-dark-secondary"
                        :aria-label="`Storno nach ${bezugsName} in ${prozent ? 'Prozent' : 'Euro'}`"
                        @change="form.stornoNachBeginn = fromFeld($event)"
                      />
                      {{ prozent ? '%' : '€' }}
                    </span>
                  </td>
                  <td class="whitespace-nowrap px-2.5 py-2 text-right">{{ betrag(form.stornoNachBeginn) }}</td>
                  <td class="max-md:hidden" />
                </tr>
              </tbody>
            </table>
          </div>
          <p
            v-if="doppelt"
            class="mb-0 mt-3 text-red-700 dark:text-red-400"
            role="alert"
          >
            Zwei Stufen haben dieselbe Anzahl Tage.
          </p>
          <Button
            color="secondary"
            class="mt-4 flex items-center"
            @click="addStufe"
          >
            <PlusIcon class="size-5" />
            <span>Stufe hinzufügen</span>
          </Button>
        </Card>

        <Card title="Ausnahmen">
          <div class="flex flex-col gap-5">
            <div>
              <BasicSwitch
                v-model="form.stornoErsatzpersonFrei"
                label="Kein Storno, wenn eine Ersatzperson nachrückt"
              />
              <p class="mb-0 ml-[60px] text-gray-500 dark:text-gray-400">Wird beim Abmelden ausgewählt</p>
            </div>
            <BasicSwitch
              v-model="form.stornoTshirtVoll"
              label="Bestellte T-Shirts immer voll berechnen"
            />
            <div>
              <BasicSwitch
                v-model="form.stornoBegruendung"
                label="Begründung verlangen, wenn jemand vom Vorschlag abweicht"
              />
              <p class="mb-0 ml-[60px] text-gray-500 dark:text-gray-400">
                Beträge lassen sich bei der Person und im Abrechnungslauf ändern
              </p>
            </div>
          </div>
        </Card>
      </div>

      <div class="flex min-w-0 flex-col gap-5">
        <Card title="Ausprobieren">
          <div class="felder-zeile">
            <BasicDatepicker
              v-model="abgemeldetAm"
              label="Abgemeldet am"
              :enable-time-picker="false"
            />
          </div>
          <div
            class="mt-3.5 rounded-xl border border-primary-200 bg-primary-50 px-4 py-3.5 dark:border-primary-800 dark:bg-primary-950"
            aria-live="polite"
          >
            {{ probe.text }}
            <strong class="block text-2xl font-bold">{{ probe.betrag }}</strong>
          </div>
        </Card>
        <Card title="Text für die Teilnahmebedingungen">
          <p>Bei einer Abmeldung berechnen wir:</p>
          <ul class="mb-4 list-disc space-y-0.5 pl-5">
            <li
              v-for="zeile in text"
              :key="zeile"
            >
              {{ zeile }}
            </li>
          </ul>
          <Button
            color="secondary"
            class="flex items-center"
            full
            :disabled="dirty || uebernimmt"
            :title="dirty ? 'Erst speichern' : undefined"
            @click="uebernehmen"
          >
            <DocumentDuplicateIcon class="size-5" />
            <span>In die Bedingungen übernehmen</span>
          </Button>
        </Card>
      </div>
    </div>
    <SaveBar
      :dirty="dirty"
      :saving="isPending || doppelt"
      @discard="reset"
    />
  </ValidateForm>
</template>
