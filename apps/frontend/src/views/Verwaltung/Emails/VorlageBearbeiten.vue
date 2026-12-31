<script setup lang="ts">
import { ValidateForm } from '@codeanker/validation'
import { TrashIcon } from '@heroicons/vue/24/outline'
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import { apiClient } from '@/api'
import BasicInput from '@/components/BasicInputs/BasicInput.vue'
import BasicSwitch from '@/components/BasicInputs/BasicSwitch.vue'
import Button from '@/components/UIComponents/Button.vue'
import Card from '@/components/UIComponents/Card.vue'
import ConfirmDialog from '@/components/UIComponents/ConfirmDialog.vue'
import Loading from '@/components/UIComponents/Loading.vue'
import PageHeader from '@/components/UIComponents/PageHeader.vue'
import SaveBar from '@/components/UIComponents/SaveBar.vue'
import { useFormDraft } from '@/composables/useFormDraft'
import { useRouteTitle } from '@/composables/useRouteTitle'
import { useSpeichern } from '@/composables/useSpeichern'
import { leereAuswahl } from '@codeanker/api'
import MailEditor from './MailEditor.vue'
import { leererInhalt, sauber } from './mailInhalt'
import MailVorschau from './MailVorschau.vue'
import TitelbildWahl from './TitelbildWahl.vue'
import { useBereich, useMailVorschau, useRundmail, useVorlagen } from './useEmails'

const route = useRoute()
const router = useRouter()
const { bereich } = useBereich()
const { data: vorlagen } = useVorlagen()

const id = computed(() => (route.params.vorlageId === 'neu' ? undefined : (route.params.vorlageId as string)))
/** Aus dem Bericht einer gesendeten E-Mail */
const ausRundmail = computed(() => (id.value ? undefined : (route.query.aus as string | undefined)))
const { data: rundmail } = useRundmail(ausRundmail)

const { setTitle } = useRouteTitle()
setTitle(route.params.vorlageId === 'neu' ? 'Neue Vorlage' : 'Vorlage bearbeiten')

const leer = { name: '', beschreibung: '', betreff: '', vorschautext: '', inhalt: leererInhalt(), titelbild: 'standard', programmhinweis: false }
const quelle = computed(() => {
  if (id.value) return vorlagen.value?.vorlagen.find((vorlage) => vorlage.id === id.value)
  if (ausRundmail.value) return rundmail.value && { ...rundmail.value, name: rundmail.value.betreff, beschreibung: '' }
  return leer
})
const { form, dirty, reset, markiereGesichert } = useFormDraft(quelle, (vorlage) => ({
  name: vorlage.name,
  beschreibung: vorlage.beschreibung,
  betreff: vorlage.betreff,
  vorschautext: vorlage.vorschautext,
  inhalt: sauber(vorlage.inhalt),
  titelbild: vorlage.titelbild,
  programmhinweis: vorlage.programmhinweis,
}))

const zurueck = () => router.push({ name: 'E-Mails Vorlagen', params: bereich.value })
const { mutate: speichern, isPending } = useSpeichern(
  async () => {
    const daten = form.value!
    await apiClient.email.vorlageSpeichern.mutate({ id: id.value, daten })
    markiereGesichert(daten)
  },
  { laedt: [['email', 'vorlagen']], erfolg: 'Vorlage gespeichert', fehler: 'Die Vorlage konnte nicht gespeichert werden.', danach: zurueck }
)
const { mutate: loeschen } = useSpeichern(
  async () => {
    await apiClient.email.vorlageRemove.mutate({ id: id.value! })
    if (form.value) markiereGesichert(form.value)
  },
  { laedt: [['email', 'vorlagen']], erfolg: 'Vorlage gelöscht', fehler: 'Die Vorlage konnte nicht gelöscht werden.', danach: zurueck }
)

const { vorschau, fehler } = useMailVorschau(
  'vorlage',
  computed(() => {
    if (!form.value) return undefined
    const { betreff, vorschautext, inhalt, titelbild, programmhinweis } = form.value
    return { bereich: bereich.value, auswahl: leereAuswahl, programmhinweis, nachricht: { betreff, vorschautext, inhalt, titelbild } }
  }),
  (eingabe) => apiClient.email.vorschau.mutate(eingabe)
)
</script>

<template>
  <p v-if="vorlagen && id && !quelle">Diese Vorlage gibt es nicht mehr.</p>
  <Loading v-else-if="!form || !vorlagen" />
  <ValidateForm
    v-else
    @submit="speichern()"
  >
    <PageHeader
      :title="id ? 'Vorlage bearbeiten' : 'Neue Vorlage'"
      description="Gilt für alle Veranstaltungen. Bereits geschriebene E-Mails ändern sich nicht."
    >
      <ConfirmDialog
        v-if="id && vorlagen.darfAendern"
        title="Vorlage löschen?"
        :description="`„${form.name}“ steht dann in keiner Veranstaltung mehr zur Auswahl.`"
        action="Löschen"
        @confirm="loeschen()"
      >
        <Button
          color="danger-outline"
          class="flex items-center"
        >
          <TrashIcon class="size-5" />
          <span>Löschen</span>
        </Button>
      </ConfirmDialog>
    </PageHeader>
    <div class="grid grid-cols-1 items-start gap-5 xl:grid-cols-vorschau">
      <div class="flex min-w-0 flex-col gap-5">
        <Card title="Vorlage">
          <div class="grid gap-3.5 sm:grid-cols-2">
            <BasicInput
              v-model="form.name"
              label="Name"
              :maxlength="100"
              required
            />
            <BasicInput
              v-model="form.beschreibung"
              label="Beschreibung"
              placeholder="z.B. Geht an alle ohne Foto"
              :maxlength="200"
            />
          </div>
        </Card>
        <Card title="Nachricht">
          <div class="flex flex-col gap-4">
            <BasicInput
              v-model="form.betreff"
              label="Betreff"
              :maxlength="200"
            />
            <BasicInput
              v-model="form.vorschautext"
              label="Vorschautext"
              :maxlength="300"
            />
            <TitelbildWahl
              v-model="form.titelbild"
              mit-standard
            />
            <MailEditor
              v-model="form.inhalt"
              label="Text"
              :bausteine="[{ name: 'ticket', text: 'Ticket' }]"
            />
            <BasicSwitch
              v-model="form.programmhinweis"
              label="Hinweis zum Programm"
            />
          </div>
        </Card>
      </div>
      <MailVorschau
        :html="vorschau?.html"
        :fehler="fehler"
        :beschreibung="vorschau ? `So kommt die E-Mail bei ${vorschau.bei} an.` : undefined"
      />
    </div>
    <SaveBar
      :dirty="dirty || !!ausRundmail"
      :saving="isPending"
      @discard="ausRundmail ? zurueck() : reset()"
    />
  </ValidateForm>
</template>
