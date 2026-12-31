<script setup lang="ts">
import { useMutation } from '@tanstack/vue-query'
import { toast } from 'vue-sonner'

import { apiClient } from '@/api'
import BasicEditor from '@/components/BasicInputs/BasicEditor.vue'
import BasicInput from '@/components/BasicInputs/BasicInput.vue'
import BasicSwitch from '@/components/BasicInputs/BasicSwitch.vue'
import BasicTextArea from '@/components/BasicInputs/BasicTextArea.vue'
import { toAngaben, toAngabenData } from '@/components/forms/unterveranstaltung/angaben'
import AngabenFields from '@/components/forms/unterveranstaltung/AngabenFields.vue'
import Badge from '@/components/UIComponents/Badge.vue'
import Card from '@/components/UIComponents/Card.vue'
import Loading from '@/components/UIComponents/Loading.vue'
import PageHeader from '@/components/UIComponents/PageHeader.vue'
import SaveBar from '@/components/UIComponents/SaveBar.vue'
import { useAusschreibung } from '@/composables/useAusschreibung'
import { useFormDraft } from '@/composables/useFormDraft'
import { useRouteTitle } from '@/composables/useRouteTitle'
import { errorMessage } from '@/composables/useVeranstaltungPatch'
import { ValidateForm } from '@codeanker/validation'
import DokumenteKarte from './gliederung/DokumenteKarte.vue'
import FragenKarte from './gliederung/FragenKarte.vue'
import VomLandesverband from './VomLandesverband.vue'

const { setTitle } = useRouteTitle()
setTitle('Einstellungen')

const { id, verwaltend, ausschreibung, summary, refresh } = useAusschreibung()
const { form, dirty, reset } = useFormDraft(ausschreibung, (quelle) => ({
  angaben: toAngaben(quelle),
  veroeffentlicht: quelle.veroeffentlicht,
}))

const { mutate: speichern, isPending } = useMutation({
  mutationFn: () =>
    apiClient.unterveranstaltung.verwaltungPatch.mutate({
      id: id.value,
      data: { ...toAngabenData(form.value!.angaben), veroeffentlicht: form.value!.veroeffentlicht },
    }),
  onSuccess: async () => {
    await refresh()
    // Der Server räumt Leerzeichen und leere Zeilen auf
    reset()
    toast.success('Änderungen gespeichert')
  },
  onError: (error) => toast.error(errorMessage(error, 'Die Änderungen konnten nicht gespeichert werden.')),
})
</script>

<template>
  <Loading
    v-if="!ausschreibung || !form"
    color="primary"
  />
  <template v-else>
    <PageHeader
      title="Einstellungen"
      :description="
        verwaltend
          ? `${ausschreibung.gliederung.name} beim ${ausschreibung.veranstaltung.name}`
          : `Eure Veranstaltung beim ${ausschreibung.veranstaltung.name}`
      "
    />
    <ValidateForm @submit="speichern()">
      <div class="grid grid-cols-1 items-start gap-5 xl:grid-cols-detail">
        <div class="flex min-w-0 flex-col gap-5">
          <VomLandesverband :veranstaltung="ausschreibung.veranstaltung" />

          <Card :title="verwaltend ? 'Angaben' : 'Eure Angaben'">
            <AngabenFields
              v-model="form.angaben"
              :meldezeitraum="ausschreibung.veranstaltung"
              :hinweis="summary ? `${summary.anmeldungen.BESTAETIGT} bestätigt` : undefined"
            />
            <BasicInput
              v-if="verwaltend"
              v-model="form.angaben.beschreibung"
              class="mt-4"
              label="Eigener Titel"
              placeholder="Unterscheidet mehrere Ausschreibungen einer Gliederung"
            />
          </Card>

          <section class="card">
            <BasicEditor
              v-model="form.angaben.bedingungen"
              label="Bedingungen der Gliederung"
              compact
            />
            <p class="mb-0 mt-1.5 text-slate-600 dark:text-gray-400">
              Stehen zusätzlich zu den Bedingungen des Landesverbands im Formular.
            </p>
          </section>

          <Card
            title="Reise und Kontakt"
            description="Steht bei jedem Ticket, sobald die Anmeldung bestätigt ist."
          >
            <div class="flex flex-col gap-4">
              <div class="felder-zeile">
                <BasicTextArea
                  v-model="form.angaben.anreise"
                  label="Anreise"
                  placeholder="z.B. Freitag, 15 Uhr, Parkplatz am Vereinsheim"
                  :rows="2"
                />
                <BasicTextArea
                  v-model="form.angaben.rueckreise"
                  label="Rückreise"
                  placeholder="z.B. Montag, gegen 13 Uhr am Vereinsheim"
                  :rows="2"
                />
              </div>
              <div class="felder-zeile">
                <BasicInput
                  v-model="form.angaben.kontaktName"
                  label="Kontaktname"
                  hinweis="Ansprechperson vor Ort"
                  placeholder="Vor- und Nachname"
                />
                <BasicInput
                  v-model="form.angaben.kontaktTelefon"
                  type="tel"
                  label="Telefon"
                  placeholder="Nummer für die Tage vor Ort"
                />
                <BasicTextArea
                  v-model="form.angaben.packliste"
                  class="ganze-zeile"
                  label="Packliste"
                  placeholder="z.B. Schlafsack"
                  hinweis="Ein Eintrag je Zeile"
                  :rows="6"
                />
              </div>
            </div>
          </Card>
        </div>

        <div class="flex min-w-0 flex-col gap-5">
          <Card title="Sichtbarkeit">
            <template #aside>
              <Badge
                :text="form.veroeffentlicht ? 'Veröffentlicht' : 'Entwurf'"
                :color="form.veroeffentlicht ? 'secondary' : 'muted'"
              />
            </template>
            <BasicSwitch
              v-model="form.veroeffentlicht"
              label="Seite veröffentlicht"
              :hinweis="form.veroeffentlicht ? 'Der Link funktioniert für alle' : 'Anmelden geht nur mit einem Anmeldelink'"
            />
          </Card>
          <!-- Für Admins sind das eigene Reiter der Ausschreibung -->
          <template v-if="!verwaltend">
            <FragenKarte />
            <DokumenteKarte />
          </template>
        </div>
      </div>
      <SaveBar
        :dirty="dirty"
        :saving="isPending"
        @discard="reset"
      />
    </ValidateForm>
  </template>
</template>
