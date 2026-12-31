<script setup lang="ts">
import { formatBytes } from '@codeanker/helpers'
import { ValidateForm } from '@codeanker/validation'
import { ChevronRightIcon, DocumentTextIcon, PaperAirplaneIcon, PaperClipIcon, XMarkIcon } from '@heroicons/vue/24/outline'
import { useMutation, useQueryClient } from '@tanstack/vue-query'
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { toast } from 'vue-sonner'

import { apiClient } from '@/api'
import BasicInput from '@/components/BasicInputs/BasicInput.vue'
import BasicSelect from '@/components/BasicInputs/BasicSelect.vue'
import BasicSwitch from '@/components/BasicInputs/BasicSwitch.vue'
import Badge from '@/components/UIComponents/Badge.vue'
import Button from '@/components/UIComponents/Button.vue'
import Card from '@/components/UIComponents/Card.vue'
import ConfirmDialog from '@/components/UIComponents/ConfirmDialog.vue'
import Loading from '@/components/UIComponents/Loading.vue'
import PageHeader from '@/components/UIComponents/PageHeader.vue'
import { useFormDraft } from '@/composables/useFormDraft'
import { useRouteTitle } from '@/composables/useRouteTitle'
import { errorMessage } from '@/composables/useVeranstaltungPatch'
import { handleUpload } from '@/helpers/handleUpload'
import { leereAuswahl, type Auswahl, type MailInhalt, type RouterOutput } from '@codeanker/api'
import AnWen from './AnWen.vue'
import MailEditor from './MailEditor.vue'
import { istLeer, leererInhalt, sauber } from './mailInhalt'
import MailVorschau from './MailVorschau.vue'
import TitelbildWahl from './TitelbildWahl.vue'
import { useBereich, useMailVorschau, useRundmail, useVorlagen } from './useEmails'
import { standBadge } from './stand'

type Vorlage = RouterOutput['email']['vorlagen']['vorlagen'][number]
type Quelle = {
  betreff: string
  vorschautext: string
  inhalt: MailInhalt
  titelbild: string
  programmhinweis: boolean
  auswahl: Auswahl
  antwortAn: string | null
  anhaenge: { id: string; name: string; groesse: string }[]
}

const { setTitle } = useRouteTitle()
setTitle('E-Mail schreiben')

const route = useRoute()
const router = useRouter()
const queryClient = useQueryClient()
const { bereich, inGliederung, veranstaltung, optionen, adresse } = useBereich()

const id = computed(() => (route.params.rundmailId as string | undefined) || undefined)
const kopieVon = computed(() => (id.value ? undefined : (route.query.kopie as string | undefined)))
const { data: gespeichert } = useRundmail(id)
const { data: original } = useRundmail(kopieVon)
const { data: vorlagen } = useVorlagen()

/** Aus der Liste der Anmeldungen kommen die gewählten Personen mit. Sie stehen nicht in der Adresse, die IDs wären zu lang. */
const { anmeldungIds = [] } = window.history.state as { anmeldungIds?: string[] }
const leer: Quelle = {
  betreff: '',
  vorschautext: '',
  inhalt: leererInhalt(),
  titelbild: 'standard',
  programmhinweis: false,
  auswahl: { ...leereAuswahl, anmeldungIds },
  antwortAn: null,
  anhaenge: [],
}
const vorgabe = computed<Quelle | undefined>(() => {
  if (id.value) return gespeichert.value
  // Anhänge gehören zur alten E-Mail und werden nicht übernommen
  if (kopieVon.value) return original.value && { ...original.value, anhaenge: [] }
  if (!route.query.vorlage) return leer
  const vorlage = vorlagen.value?.vorlagen.find(({ id }) => id === route.query.vorlage)
  if (vorlage) return { ...leer, ...ausVorlage(vorlage) }
  return vorlagen.value && leer
})
const ausVorlage = ({ betreff, vorschautext, inhalt, titelbild, programmhinweis }: Vorlage) => ({
  betreff,
  vorschautext,
  inhalt,
  titelbild,
  programmhinweis,
})

const { form, dirty, markiereGesichert } = useFormDraft(vorgabe, (quelle) => ({
  betreff: quelle.betreff,
  vorschautext: quelle.vorschautext,
  inhalt: sauber(quelle.inhalt),
  titelbild: quelle.titelbild,
  programmhinweis: quelle.programmhinweis,
  auswahl: { ...leereAuswahl, ...quelle.auswahl },
  antwortAn: quelle.antwortAn ?? '',
  anhaenge: quelle.anhaenge.map(({ id, name, groesse }) => ({ id, name, groesse })),
}))
type Form = NonNullable<typeof form.value>

// Wer eine Kopie anlegt, soll nicht erst beim Empfang merken, dass die Anhänge fehlen
watch(original, (mail) => {
  if (mail && mail.anhaenge.length > 0 && !id.value) toast.info('Anhänge werden nicht kopiert. Bitte füge sie neu hinzu.')
})
// Gesendetes lässt sich nicht mehr bearbeiten, z.B. über einen alten Link
watch(
  gespeichert,
  (mail) => {
    if (mail && !['ENTWURF', 'GEPLANT'].includes(mail.zustellung.stand)) void router.replace(adresse('E-Mail Bericht', mail.id))
  },
  { immediate: true }
)

const vorlageId = ref<string>()
const gewaehlte = ref<Vorlage>()
/** Text der zuletzt übernommenen Vorlage. Wer ihn verändert hat, wird vor dem Ersetzen gefragt. */
const uebernommen = ref<string>()
const vorlagenOptionen = computed(() => (vorlagen.value?.vorlagen ?? []).map(({ id, name }) => ({ value: id, label: name })))
watch(
  [vorlagen, form],
  () => {
    if (vorlageId.value || id.value || !form.value || !route.query.vorlage) return
    vorlageId.value = route.query.vorlage as string
    uebernommen.value = JSON.stringify(form.value.inhalt)
  },
  { immediate: true }
)
function waehleVorlage(neu: string | number | undefined) {
  const vorlage = vorlagen.value?.vorlagen.find((eintrag) => eintrag.id === neu)
  if (!vorlage || !form.value) return
  if (istLeer(form.value.inhalt) || JSON.stringify(form.value.inhalt) === uebernommen.value) uebernehmen(vorlage)
  else gewaehlte.value = vorlage
}
function uebernehmen(vorlage: Vorlage) {
  if (!form.value) return
  const angaben = ausVorlage(vorlage)
  const inhalt = sauber(vorlage.inhalt)
  form.value = { ...form.value, ...angaben, betreff: vorlage.betreff || form.value.betreff, inhalt }
  vorlageId.value = vorlage.id
  uebernommen.value = JSON.stringify(inhalt)
  gewaehlte.value = undefined
}

const mitAntwort = ref(false)
watch(
  () => form.value === undefined,
  () => (mitAntwort.value = !!form.value?.antwortAn),
  { immediate: true }
)
watch(mitAntwort, (an) => {
  if (!form.value || inGliederung.value) return
  if (!an) form.value.antwortAn = ''
  else if (form.value.antwortAn === '') form.value.antwortAn = optionen.value?.eigeneEmail ?? ''
})

const speichere = async (stand: Form) => {
  const { anhaenge, antwortAn, ...daten } = stand
  const ergebnis = await apiClient.email.speichern.mutate({
    id: id.value,
    bereich: bereich.value,
    daten: { ...daten, antwortAn: antwortAn?.trim() || null, anhangIds: anhaenge.map((anhang) => anhang.id) },
  })
  markiereGesichert(stand)
  await queryClient.invalidateQueries({ queryKey: ['email'] })
  return ergebnis.id
}
type Danach = 'bleiben' | 'pruefen' | 'testen'
const { mutate: speichern, isPending } = useMutation({
  mutationFn: async (danach: Danach) => {
    const stand = JSON.parse(JSON.stringify(form.value)) as Form
    const neueId = id.value && !dirty.value ? id.value : await speichere(stand)
    // Ein zweites Speichern soll denselben Entwurf treffen
    if (!id.value) await router.replace(adresse('E-Mail schreiben', neueId))
    if (danach === 'testen') {
      const { email } = await apiClient.email.testSenden.mutate({ id: neueId })
      return `Test an ${email} gesendet`
    }
    if (danach === 'pruefen') {
      await router.push(adresse('E-Mail prüfen', neueId))
      return undefined
    }
    return gespeichert.value?.zustellung.stand === 'GEPLANT' ? 'E-Mail gespeichert' : 'Entwurf gespeichert'
  },
  onSuccess: (text) => {
    if (text) toast.success(text)
  },
  onError: (error) => toast.error(errorMessage(error, 'Die E-Mail konnte nicht gespeichert werden.')),
})
function weiter() {
  if (form.value && istLeer(form.value.inhalt)) toast.error('Die E-Mail hat noch keinen Text.')
  else speichern('pruefen')
}

const { mutate: anhaengen, isPending: laedtHoch } = useMutation({
  mutationFn: async (dateien: File[]) => {
    for (const datei of dateien) {
      const { id } = await handleUpload(datei)
      const anhang = { id, name: datei.name, groesse: formatBytes(datei.size) }
      // In der Reihenfolge des Servers, sonst sähe der Entwurf nach dem Speichern geändert aus
      form.value?.anhaenge.push(anhang)
      form.value?.anhaenge.sort((a, b) => (a.id < b.id ? -1 : 1))
    }
  },
  onError: (error) => toast.error(errorMessage(error, 'Die Datei konnte nicht hochgeladen werden.')),
})
function dateienGewaehlt(event: Event) {
  const feld = event.target as HTMLInputElement
  anhaengen(Array.from(feld.files ?? []))
  feld.value = ''
}

const { vorschau, fehler } = useMailVorschau(
  'rundmail',
  computed(() => {
    if (!form.value) return undefined
    const { auswahl, programmhinweis, betreff, vorschautext, inhalt, titelbild } = form.value
    return { bereich: bereich.value, auswahl, programmhinweis, nachricht: { betreff, vorschautext, inhalt, titelbild }, id: id.value }
  }),
  (eingabe) => apiClient.email.vorschau.mutate(eingabe)
)
const badge = computed(() => (gespeichert.value ? standBadge(gespeichert.value.zustellung) : { color: 'muted' as const, text: 'Entwurf' }))
</script>

<template>
  <Loading v-if="!form || !optionen" />
  <ValidateForm
    v-else
    @submit="weiter"
  >
    <PageHeader
      title="E-Mail schreiben"
      :description="veranstaltung?.name"
    >
      <template #badge>
        <Badge v-bind="badge" />
      </template>
      <Button
        color="outline"
        :disabled="isPending || (!!id && !dirty)"
        @click="speichern('bleiben')"
        >{{ badge.text === 'Entwurf' ? 'Entwurf speichern' : 'Speichern' }}</Button
      >
      <Button
        type="submit"
        class="flex items-center"
        :disabled="isPending || laedtHoch"
      >
        <span>Weiter zum Prüfen</span>
        <ChevronRightIcon class="size-5" />
      </Button>
    </PageHeader>
    <div class="grid grid-cols-1 items-start gap-5 xl:grid-cols-vorschau">
      <div class="flex min-w-0 flex-col gap-5">
        <AnWen
          v-model="form.auswahl"
          :programmhinweis="form.programmhinweis"
        />
        <Card title="Nachricht">
          <div class="flex flex-col gap-4">
            <div class="grid gap-3.5 sm:grid-cols-2">
              <BasicSelect
                :model-value="vorlageId"
                label="Vorlage"
                placeholder="Ohne Vorlage"
                :options="vorlagenOptionen"
                @update:model-value="waehleVorlage"
              />
              <BasicInput
                :model-value="optionen.absender"
                label="Absender"
                disabled
              />
            </div>
            <BasicInput
              v-if="inGliederung"
              v-model="form.antwortAn"
              type="email"
              label="Antworten an"
              placeholder="z.B. fahrten@example.org"
            />
            <BasicInput
              v-model="form.betreff"
              label="Betreff"
              :maxlength="200"
              required
            />
            <div>
              <BasicInput
                v-model="form.vorschautext"
                label="Vorschautext"
                :maxlength="300"
              />
              <p class="mb-0 mt-1.5 text-sm text-slate-600 dark:text-gray-400">Steht im Postfach neben dem Betreff.</p>
            </div>
            <TitelbildWahl
              v-if="optionen.titelbildErlaubt"
              v-model="form.titelbild"
              mit-standard
            />
            <MailEditor
              v-model="form.inhalt"
              label="Text"
              :bausteine="[{ name: 'ticket', text: 'Ticket' }]"
            />
          </div>
        </Card>
        <Card title="Anhänge">
          <ul class="mb-0">
            <li
              v-for="(anhang, index) in form.anhaenge"
              :key="anhang.id"
              class="mb-3 flex items-center gap-3.5"
            >
              <DocumentTextIcon
                class="size-5 shrink-0 text-primary-700 dark:text-primary-400"
                aria-hidden="true"
              />
              <span class="min-w-0 grow">
                <span class="block break-words font-medium">{{ anhang.name }}</span>
                <span class="block text-sm text-slate-600 dark:text-gray-400">{{ anhang.groesse }}</span>
              </span>
              <button
                type="button"
                class="rounded-lg border border-gray-200 p-2 hover:bg-gray-50 dark:border-gray-700 dark:hover:bg-gray-800"
                :aria-label="`${anhang.name} entfernen`"
                title="Entfernen"
                @click="form.anhaenge.splice(index, 1)"
              >
                <XMarkIcon class="size-4" />
              </button>
            </li>
          </ul>
          <div class="flex flex-wrap items-center gap-3">
            <label
              class="flex cursor-pointer items-center gap-2 rounded-lg border border-gray-200 px-4 py-2 font-medium focus-within:ring-2 focus-within:ring-primary-700 hover:bg-gray-50 dark:border-gray-700 dark:hover:bg-gray-800"
            >
              <PaperClipIcon
                class="size-5"
                aria-hidden="true"
              />
              {{ laedtHoch ? 'Wird hochgeladen' : 'Datei anhängen' }}
              <input
                type="file"
                class="sr-only"
                multiple
                :disabled="laedtHoch"
                @change="dateienGewaehlt"
              />
            </label>
            <span class="text-sm text-slate-600 dark:text-gray-400">Zusammen höchstens 10 MB</span>
          </div>
        </Card>
      </div>
      <div class="flex min-w-0 flex-col gap-5">
        <MailVorschau
          :html="vorschau?.html"
          :fehler="fehler"
          :beschreibung="vorschau ? `So kommt die E-Mail bei ${vorschau.bei} an.` : undefined"
        />
        <Card title="Vor dem Versand">
          <div class="flex flex-col gap-4">
            <Button
              color="outline"
              class="flex w-full items-center justify-center"
              :disabled="isPending || laedtHoch"
              @click="speichern('testen')"
            >
              <PaperAirplaneIcon class="size-5" />
              <span>Test an mich senden</span>
            </Button>
            <template v-if="!inGliederung">
              <BasicSwitch
                v-model="mitAntwort"
                label="Antworten an eine Adresse"
              />
              <BasicInput
                v-if="mitAntwort"
                v-model="form.antwortAn"
                type="email"
                name="Antworten an"
                aria-label="Antworten an"
                required
              />
            </template>
            <div>
              <BasicSwitch
                v-model="form.programmhinweis"
                label="Hinweis zum Programm"
              />
              <p class="mb-0 ml-[58px] text-sm text-slate-600 dark:text-gray-400">
                Geht nicht an Personen, die solche Hinweise im Profil abbestellt haben.
              </p>
            </div>
          </div>
        </Card>
      </div>
    </div>
    <ConfirmDialog
      :open="!!gewaehlte"
      title="Vorlage übernehmen?"
      :description="`Betreff und Text werden durch die Vorlage „${gewaehlte?.name}“ ersetzt.`"
      action="Übernehmen"
      color="primary"
      @confirm="gewaehlte && uebernehmen(gewaehlte)"
      @update:open="(offen) => !offen && (gewaehlte = undefined)"
    />
  </ValidateForm>
</template>
