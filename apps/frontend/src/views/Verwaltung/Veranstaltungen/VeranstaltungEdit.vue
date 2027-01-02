<script setup lang="ts">
import { TrashIcon } from '@heroicons/vue/24/outline'
import { useMutation, useQueryClient } from '@tanstack/vue-query'
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { toast } from 'vue-sonner'

import { apiClient } from '@/api'
import AnmeldeformularKarte from '@/components/forms/veranstaltung/AnmeldeformularKarte.vue'
import OeffentlicheSeiteKarte from '@/components/forms/veranstaltung/OeffentlicheSeiteKarte.vue'
import {
  mahlzeitTypen,
  toVeranstaltungData,
  toVeranstaltungForm,
} from '@/components/forms/veranstaltung/veranstaltungForm'
import VeranstaltungFields from '@/components/forms/veranstaltung/VeranstaltungFields.vue'
import Button from '@/components/UIComponents/Button.vue'
import Card from '@/components/UIComponents/Card.vue'
import ConfirmDialog from '@/components/UIComponents/ConfirmDialog.vue'
import SaveBar from '@/components/UIComponents/SaveBar.vue'
import { useAktiveVeranstaltung } from '@/composables/useAktiveVeranstaltung'
import { useFormDraft } from '@/composables/useFormDraft'
import { errorMessage, useVeranstaltungPatch } from '@/composables/useVeranstaltungPatch'
import type { MahlzeitType } from '@codeanker/api'
import { ValidateForm } from '@codeanker/validation'

const { veranstaltung } = useAktiveVeranstaltung()
const router = useRouter()
const queryClient = useQueryClient()

const { form, dirty, reset } = useFormDraft(veranstaltung, (v) => ({
  angaben: toVeranstaltungForm(v),
  mahlzeiten: mahlzeitTypen.map(({ type }) => type).filter((t) => v.mahlzeiten.some(({ type }) => type === t)),
}))

function toggleMahlzeit(type: MahlzeitType) {
  if (!form.value) return
  const { mahlzeiten } = form.value
  // Feste Reihenfolge, damit Aus- und wieder Einschalten nicht als Änderung zählt
  form.value.mahlzeiten = mahlzeitTypen
    .map((typ) => typ.type)
    .filter((t) => (t === type ? !mahlzeiten.includes(t) : mahlzeiten.includes(t)))
}

const anzahlMahlzeiten = computed(() => {
  const { beginn, ende } = form.value?.angaben ?? {}
  const gewaehlt = form.value?.mahlzeiten ?? []
  if (!beginn || !ende || ende < beginn) return 0
  const naechte = Math.round((ende.getTime() - beginn.getTime()) / (24 * 60 * 60 * 1000))
  if (naechte === 0) return gewaehlt.includes('MITTAGESSEN') ? 1 : 0
  return naechte * gewaehlt.length
})

const { mutate: patch, isPending } = useVeranstaltungPatch()

function save() {
  if (!form.value || !veranstaltung.value) return
  patch({
    id: veranstaltung.value.id,
    data: toVeranstaltungData(form.value.angaben),
    mahlzeiten: form.value.mahlzeiten,
  })
}

const loeschenOffen = ref(false)
const { mutate: remove } = useMutation({
  mutationFn: () => apiClient.veranstaltung.verwaltungRemove.mutate({ id: veranstaltung.value!.id }),
  onSuccess: async () => {
    reset()
    toast.success('Veranstaltung gelöscht')
    await router.push({ name: 'Dashboard' })
    await queryClient.invalidateQueries({ queryKey: ['veranstaltung', 'list'] })
  },
  onError: (error) => toast.error(errorMessage(error, 'Die Veranstaltung konnte nicht gelöscht werden.')),
})
</script>

<template>
  <ValidateForm
    v-if="form && veranstaltung"
    @submit="save"
  >
    <section
      v-if="veranstaltung.entwurf"
      class="card mb-5 flex flex-wrap items-center justify-between gap-3 bg-yellow-50 dark:bg-yellow-950"
    >
      <div>
        <h2 class="mb-0 text-base font-semibold">Entwurf</h2>
        <p class="mb-0">Nur System Admins sehen ihn. Gliederungen können noch keine Ausschreibung anlegen.</p>
      </div>
      <Button
        :disabled="isPending || dirty"
        @click="patch({ id: veranstaltung.id, data: { entwurf: false } })"
        >Veröffentlichen</Button
      >
    </section>

    <div class="grid grid-cols-1 items-start gap-5 xl:grid-cols-detail">
      <div class="flex min-w-0 flex-col gap-5">
        <Card title="Veranstaltung">
          <VeranstaltungFields
            v-model="form.angaben"
            :gruppen="['name', 'art', 'zeitraum', 'ort', 'aufbau', 'beschreibung']"
          />
        </Card>
        <Card
          title="Anmeldung"
          description="Diese Werte gelten als Vorgabe für die Gliederungen."
        >
          <VeranstaltungFields
            v-model="form.angaben"
            :gruppen="['anmeldung']"
            :bestaetigt="veranstaltung.anzahlAnmeldungen"
          />
        </Card>
      </div>

      <div class="flex min-w-0 flex-col gap-5">
        <AnmeldeformularKarte v-model="form.angaben.fotoAbfragen" />
        <OeffentlicheSeiteKarte
          v-model="form.angaben"
          :nach-art="veranstaltung.gestaltungNachArt[form.angaben.art]"
        />
        <Card title="Adresse im Netz">
          <VeranstaltungFields
            v-model="form.angaben"
            :gruppen="['hostname']"
          />
        </Card>
        <Card
          title="Mahlzeiten"
          :description="
            anzahlMahlzeiten === 1
              ? 'Aus dem Zeitraum entsteht 1 Mahlzeit.'
              : `Aus dem Zeitraum entstehen ${anzahlMahlzeiten} Mahlzeiten.`
          "
        >
          <div class="flex flex-col gap-4">
            <label
              v-for="{ type, name } in mahlzeitTypen"
              :key="type"
              class="flex items-center gap-2.5"
            >
              <input
                type="checkbox"
                :checked="form.mahlzeiten.includes(type)"
                @change="toggleMahlzeit(type)"
              />
              {{ name }}
            </label>
          </div>
        </Card>
        <Card
          title="Veranstaltung löschen"
          description="Geht nur, solange es keine bestätigten Anmeldungen gibt."
        >
          <Button
            color="danger-outline"
            class="flex items-center"
            :disabled="veranstaltung.anzahlAnmeldungen > 0"
            @click="loeschenOffen = true"
          >
            <TrashIcon class="size-5" />
            <span>Löschen</span>
          </Button>
        </Card>
      </div>
    </div>

    <SaveBar
      :dirty="dirty"
      :saving="isPending"
      @discard="reset"
    />
    <ConfirmDialog
      v-model:open="loeschenOffen"
      :title="`${veranstaltung.name} löschen?`"
      description="Ausschreibungen, Programm, Felder und nicht bestätigte Anmeldungen werden mitgelöscht. Das lässt sich nicht rückgängig machen."
      action="Löschen"
      @confirm="remove()"
    />
  </ValidateForm>
</template>
