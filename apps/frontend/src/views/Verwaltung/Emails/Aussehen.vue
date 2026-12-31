<script setup lang="ts">
import { ValidateForm } from '@codeanker/validation'
import { ArrowUpTrayIcon, TrashIcon } from '@heroicons/vue/24/outline'
import { useMutation, useQuery } from '@tanstack/vue-query'
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { toast } from 'vue-sonner'

import { apiClient } from '@/api'
import BasicInput from '@/components/BasicInputs/BasicInput.vue'
import BasicSwitch from '@/components/BasicInputs/BasicSwitch.vue'
import BasicTextArea from '@/components/BasicInputs/BasicTextArea.vue'
import Button from '@/components/UIComponents/Button.vue'
import Card from '@/components/UIComponents/Card.vue'
import Loading from '@/components/UIComponents/Loading.vue'
import NurAnsehen from '@/components/UIComponents/NurAnsehen.vue'
import SaveBar from '@/components/UIComponents/SaveBar.vue'
import { useFormDraft } from '@/composables/useFormDraft'
import { useSpeichern } from '@/composables/useSpeichern'
import { errorMessage } from '@/composables/useVeranstaltungPatch'
import { mailfarben } from '@codeanker/api'
import EmailsRahmen from './EmailsRahmen.vue'
import { bildarten, ladeMailbildHoch, titelbildUrl } from './mailbild'
import MailVorschau from './MailVorschau.vue'
import TitelbildWahl from './TitelbildWahl.vue'
import { useMailVorschau } from './useEmails'

const route = useRoute()
const veranstaltungId = computed(() => route.params.veranstaltungId as string)
const { data } = useQuery({
  queryKey: ['email', 'aussehen', { veranstaltungId }],
  queryFn: () => apiClient.email.aussehen.query({ veranstaltungId: veranstaltungId.value }),
  meta: { seite: true },
})
const gesperrt = computed(() => !data.value?.darfAendern)
const { form, dirty, reset } = useFormDraft(
  computed(() => data.value?.aussehen),
  (aussehen) => ({ ...aussehen })
)

const { mutate: speichern, isPending } = useSpeichern(
  () => apiClient.email.aussehenPatch.mutate({ veranstaltungId: veranstaltungId.value, daten: form.value! }),
  { laedt: [['email', 'aussehen']], erfolg: 'Aussehen gespeichert', fehler: 'Das Aussehen konnte nicht gespeichert werden.' }
)
const { mutate: logoHochladen, isPending: laedtLogo } = useMutation({
  mutationFn: ladeMailbildHoch,
  onSuccess: (id) => {
    if (form.value) form.value.logoId = id
  },
  onError: (error) => toast.error(errorMessage(error, 'Das Logo konnte nicht hochgeladen werden.')),
})
function logoGewaehlt(event: Event) {
  const feld = event.target as HTMLInputElement
  if (feld.files?.[0]) logoHochladen(feld.files[0])
  feld.value = ''
}

const { vorschau, fehler } = useMailVorschau(
  'aussehen',
  computed(() => form.value && { veranstaltungId: veranstaltungId.value, daten: form.value }),
  (eingabe) => apiClient.email.aussehenVorschau.mutate(eingabe)
)
</script>

<template>
  <EmailsRahmen beschreibung="Das Aussehen gilt für alle E-Mails dieser Veranstaltung, auch für die automatischen.">
    <Loading v-if="!form" />
    <ValidateForm
      v-else
      @submit="speichern()"
    >
      <div class="grid grid-cols-1 items-start gap-5 xl:grid-cols-gestaltung">
        <div class="min-w-0"><NurAnsehen :gesperrt="gesperrt"><div class="flex flex-col gap-5">
          <Card title="Kopf">
            <div class="mb-4 flex flex-wrap items-center gap-4">
              <span
                class="flex h-16 w-24 items-center justify-center rounded-lg p-2"
                :style="{ backgroundColor: form.farbe }"
              >
                <img
                  :src="form.logoId ? `/api/mail/bild/${form.logoId}` : '/img/mail/logo.png'"
                  alt="Logo"
                  class="max-h-full max-w-full object-contain"
                />
              </span>
              <template v-if="!gesperrt">
                <label
                  class="flex cursor-pointer items-center gap-2 rounded-lg border border-gray-200 px-4 py-[7px] font-medium focus-within:ring-2 focus-within:ring-primary-700 hover:bg-gray-50 dark:border-gray-700 dark:hover:bg-gray-800"
                >
                  <ArrowUpTrayIcon
                    class="size-5"
                    aria-hidden="true"
                  />
                  {{ laedtLogo ? 'Wird hochgeladen' : 'Logo austauschen' }}
                  <input
                    type="file"
                    class="sr-only"
                    :accept="bildarten"
                    :disabled="laedtLogo"
                    @change="logoGewaehlt"
                  />
                </label>
                <Button
                  v-if="form.logoId"
                  color="outline"
                  @click="form.logoId = null"
                  >Standardlogo</Button
                >
              </template>
            </div>
            <fieldset>
              <legend class="mb-2 font-medium">Farbe für Kopf und Schaltflächen</legend>
              <div class="flex flex-wrap gap-3">
                <label
                  v-for="{ wert, name } in mailfarben"
                  :key="wert"
                  class="cursor-pointer rounded-full border-2 p-1 focus-within:ring-2 focus-within:ring-primary-700 focus-within:ring-offset-2 dark:focus-within:ring-offset-gray-900"
                  :class="form.farbe === wert ? 'border-primary-700 dark:border-primary-400' : 'border-transparent'"
                  :title="name"
                >
                  <input
                    v-model="form.farbe"
                    type="radio"
                    name="farbe"
                    class="sr-only"
                    :value="wert"
                  />
                  <span
                    class="block size-8 rounded-full"
                    :style="{ backgroundColor: wert }"
                  />
                  <span class="sr-only">{{ name }}</span>
                </label>
              </div>
            </fieldset>
          </Card>
          <Card
            title="Titelbild"
            description="Kann in jeder E-Mail geändert oder weggelassen werden."
          >
            <img
              v-if="titelbildUrl(form.titelbild)"
              :src="titelbildUrl(form.titelbild)"
              alt="Titelbild der E-Mails"
              class="mb-3.5 h-[150px] w-full rounded-lg object-cover"
            />
            <div class="flex flex-wrap items-end gap-2.5">
              <TitelbildWahl
                v-model="form.titelbild"
                class="grow"
                :disabled="gesperrt"
              />
              <Button
                v-if="form.titelbild !== 'ohne' && !gesperrt"
                color="outline"
                class="flex items-center"
                @click="form.titelbild = 'ohne'"
              >
                <TrashIcon class="size-5" />
                <span>Entfernen</span>
              </Button>
            </div>
          </Card>
          <Card title="Fußzeile">
            <div class="flex flex-col gap-4">
              <BasicInput
                v-model="form.fussName"
                label="Name"
                :maxlength="100"
                :disabled="gesperrt"
                required
              />
              <BasicTextArea
                v-model="form.grussformel"
                label="Grußformel"
                :rows="2"
                :maxlength="300"
                :disabled="gesperrt"
              />
              <div>
                <BasicSwitch
                  v-model="form.grundNennen"
                  label="Grund der E-Mail nennen"
                  :disabled="gesperrt"
                />
                <p class="mb-0 ml-[58px] text-slate-600 dark:text-gray-400">z.B. weil Mila Petersen angemeldet ist</p>
              </div>
              <p class="mb-0 text-slate-600 dark:text-gray-400">Impressum und Datenschutz stehen immer in der Fußzeile.</p>
            </div>
          </Card>
          <Card title="Gliederungen">
            <div class="flex flex-col gap-4">
              <div>
                <BasicSwitch
                  v-model="form.gliederungName"
                  label="Eigener Name im Kopf und in der Fußzeile"
                  :disabled="gesperrt"
                />
                <p class="mb-0 ml-[58px] text-slate-600 dark:text-gray-400">
                  Die Farbe bleibt gleich, damit alle E-Mails zusammengehören.
                </p>
              </div>
              <BasicSwitch
                v-model="form.gliederungTitelbild"
                label="Eigenes Titelbild erlauben"
                :disabled="gesperrt"
              />
            </div>
          </Card>
        </div></NurAnsehen></div>
        <MailVorschau
          :html="vorschau?.html"
          :fehler="fehler"
          start="rechner"
        />
      </div>
      <SaveBar
        :dirty="dirty"
        :saving="isPending"
        @discard="reset"
      />
    </ValidateForm>
  </EmailsRahmen>
</template>
