<script setup lang="ts">
import { ValidateForm } from '@codeanker/validation'
import { ArrowUturnLeftIcon } from '@heroicons/vue/24/outline'
import { computed } from 'vue'
import { useRoute } from 'vue-router'

import { apiClient } from '@/api'
import BasicInput from '@/components/BasicInputs/BasicInput.vue'
import Button from '@/components/UIComponents/Button.vue'
import Card from '@/components/UIComponents/Card.vue'
import ConfirmDialog from '@/components/UIComponents/ConfirmDialog.vue'
import Loading from '@/components/UIComponents/Loading.vue'
import NurAnsehen from '@/components/UIComponents/NurAnsehen.vue'
import PageHeader from '@/components/UIComponents/PageHeader.vue'
import SaveBar from '@/components/UIComponents/SaveBar.vue'
import { useFormDraft } from '@/composables/useFormDraft'
import { useRouteTitle } from '@/composables/useRouteTitle'
import { useSpeichern } from '@/composables/useSpeichern'
import { anlaesse, type MailAnlass } from '@codeanker/api'
import MailEditor from './MailEditor.vue'
import { sauber } from './mailInhalt'
import MailVorschau from './MailVorschau.vue'
import { useAutomatische } from './useAutomatische'
import { useMailVorschau } from './useEmails'

const { setTitle } = useRouteTitle()
setTitle('Text ändern')

const route = useRoute()
const anlass = computed(() => String(route.params.anlass).toUpperCase() as MailAnlass)
const angaben = computed(() => anlaesse[anlass.value] as (typeof anlaesse)[MailAnlass] | undefined)
const { veranstaltungId, data } = useAutomatische()

const mail = computed(() => data.value?.mails.find((eintrag) => eintrag.anlass === anlass.value))
const { form, dirty, reset, markiereGesichert } = useFormDraft(mail, ({ betreff, inhalt }) => ({ betreff, inhalt: sauber(inhalt) }))

const laedt = [['email', 'automatische']]
const { mutate: speichern, isPending } = useSpeichern(
  async () => {
    const text = form.value!
    await apiClient.email.automatischPatch.mutate({ veranstaltungId: veranstaltungId.value, anlass: anlass.value, text })
    markiereGesichert(text)
  },
  { laedt, erfolg: 'Text gespeichert', fehler: 'Der Text konnte nicht gespeichert werden.' }
)
const { mutate: wiederherstellen } = useSpeichern(
  () => apiClient.email.automatischPatch.mutate({ veranstaltungId: veranstaltungId.value, anlass: anlass.value, text: null }),
  { laedt, erfolg: 'Der Standardtext gilt wieder.', fehler: 'Der Text konnte nicht zurückgesetzt werden.', danach: reset }
)

const bausteine = computed(() => [
  ...(anlass.value === 'ANMELDUNG_BESTAETIGT' ? [{ name: 'ticket' as const, text: 'Ticket' }] : []),
  ...(anlass.value === 'ANMELDUNG_EINGEGANGEN' ? [{ name: 'kontohinweis' as const, text: 'Hinweis zum Konto' }] : []),
])
const { vorschau, fehler } = useMailVorschau(
  'automatisch',
  computed(() => form.value && { veranstaltungId: veranstaltungId.value, ...form.value }),
  (eingabe) => apiClient.email.automatischVorschau.mutate(eingabe)
)
</script>

<template>
  <p v-if="!angaben">Diese E-Mail gibt es nicht.</p>
  <Loading v-else-if="!form || !data" />
  <ValidateForm
    v-else
    @submit="speichern()"
  >
    <PageHeader
      :title="angaben.label"
      :description="`${angaben.text}. Geht an: ${angaben.gehtAn}`"
    >
      <ConfirmDialog
        v-if="data.darfAendern"
        title="Standardtext wiederherstellen?"
        description="Dein eigener Text und dein Betreff gehen dabei verloren."
        action="Wiederherstellen"
        @confirm="wiederherstellen()"
      >
        <Button
          color="outline"
          class="flex items-center"
        >
          <ArrowUturnLeftIcon class="size-5" />
          <span>Standardtext wiederherstellen</span>
        </Button>
      </ConfirmDialog>
    </PageHeader>
    <div class="grid grid-cols-1 items-start gap-5 xl:grid-cols-vorschau">
      <div class="min-w-0"><NurAnsehen :gesperrt="!data.darfAendern"><Card
        title="Text"
        description="Fehlt eine Angabe, fällt ihr Absatz in der E-Mail weg."
      >
        <div class="flex flex-col gap-4">
          <div>
            <BasicInput
              v-model="form.betreff"
              label="Betreff"
              :maxlength="200"
              :disabled="!data.darfAendern"
              required
            />
            <p class="mb-0 mt-1.5 text-sm text-gray-600 dark:text-gray-400">
              Platzhalter stehen im Betreff in geschweiften Klammern, z.B. {veranstaltung} oder {gliederung}.
            </p>
          </div>
          <MailEditor
            :key="anlass"
            v-model="form.inhalt"
            label="Nachricht"
            :platzhalter="angaben.platzhalter"
            :ziele="angaben.ziele"
            :foto="data.fotoAbfragen"
            :bausteine="bausteine"
            :disabled="!data.darfAendern"
          />
        </div>
      </Card></NurAnsehen></div>
      <MailVorschau
        :html="vorschau?.html"
        :fehler="fehler"
        :beschreibung="vorschau ? `Betreff: ${vorschau.betreff}` : undefined"
      />
    </div>
    <SaveBar
      :dirty="dirty"
      :saving="isPending"
      @discard="reset"
    />
  </ValidateForm>
</template>
