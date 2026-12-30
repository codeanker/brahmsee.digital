<script setup lang="ts">
import { DocumentDuplicateIcon, PlusIcon, TrashIcon } from '@heroicons/vue/24/outline'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { toast } from 'vue-sonner'

import { apiClient } from '@/api'
import BasicInput from '@/components/BasicInputs/BasicInput.vue'
import BasicSelect from '@/components/BasicInputs/BasicSelect.vue'
import RolleVergeben from '@/components/rollen/RolleVergeben.vue'
import Alert from '@/components/UIComponents/Alert.vue'
import Button from '@/components/UIComponents/Button.vue'
import Card from '@/components/UIComponents/Card.vue'
import ConfirmDialog from '@/components/UIComponents/ConfirmDialog.vue'
import Loading from '@/components/UIComponents/Loading.vue'
import PageHeader from '@/components/UIComponents/PageHeader.vue'
import SaveBar from '@/components/UIComponents/SaveBar.vue'
import UserLogo from '@/components/UIComponents/UserLogo.vue'
import { useFormDraft } from '@/composables/useFormDraft'
import { errorMessage } from '@/composables/useVeranstaltungPatch'
import { mehrzahl } from '@/helpers/mehrzahl'
import { ordneRechte } from '@codeanker/api'
import { dayjs } from '@codeanker/helpers'
import { ValidateForm } from '@codeanker/validation'
import { geltungen } from './geltungen'
import RechteTabelle from './RechteTabelle.vue'
import RolleAnlegen from './RolleAnlegen.vue'
import RollenMenue from './RollenMenue.vue'

const { rolleId } = defineProps<{ rolleId: string }>()

const router = useRouter()
const queryClient = useQueryClient()
const { data: rolle, error } = useQuery({
  meta: { seite: true },
  queryKey: ['rolle', 'get', rolleId],
  queryFn: () => apiClient.rolle.get.query({ id: rolleId }),
})
const { form, dirty, reset } = useFormDraft(rolle, ({ name, beschreibung, geltung, rechte }) => ({
  name,
  beschreibung,
  geltung,
  rechte: [...rechte] as string[],
}))
// Der Server ordnet die Rechte. Die gleiche Reihenfolge hier verhindert, dass Zurückschalten als Änderung zählt.
const rechte = computed({
  get: () => form.value?.rechte ?? [],
  set: (neu) => {
    if (form.value) form.value.rechte = ordneRechte(neu)
  },
})

const beschreibung = computed(() => {
  if (!rolle.value) return ''
  const { personen, geaendertAm, geaendertVon } = rolle.value
  const teile = [personen === 0 ? 'Niemand hat diese Rolle' : mehrzahl(personen, 'Person', 'Personen')]
  if (geaendertAm) {
    const von = geaendertVon ? ` von ${geaendertVon.firstname} ${geaendertVon.lastname}` : ''
    teile.push(`zuletzt geändert am ${dayjs(geaendertAm).format('D. MMMM')}${von}`)
  }
  return teile.join(', ')
})

const { mutate: speichern, isPending } = useMutation({
  mutationFn: () => apiClient.rolle.patch.mutate({ id: rolleId, data: form.value! }),
  onSuccess: async () => {
    await queryClient.invalidateQueries({ queryKey: ['rolle'] })
    reset()
    toast.success('Rolle gespeichert')
  },
  onError: (e) => toast.error(errorMessage(e, 'Die Rolle konnte nicht gespeichert werden.')),
})
const { mutate: loeschen, isPending: loescht } = useMutation({
  mutationFn: () => apiClient.rolle.remove.mutate({ id: rolleId }),
  onSuccess: async () => {
    reset()
    toast.success('Rolle gelöscht')
    await router.push({ name: 'Berechtigungen Rollen' })
    await queryClient.invalidateQueries({ queryKey: ['rolle'], refetchType: 'active' })
  },
  onError: (e) => toast.error(errorMessage(e, 'Die Rolle konnte nicht gelöscht werden.')),
})

const blende = ref<'vergeben' | 'kopieren'>()
</script>

<template>
  <Alert
    v-if="error"
    type="danger"
    title="Diese Rolle gibt es nicht"
  >
    Sie wurde gelöscht.
  </Alert>
  <Loading
    v-else-if="!rolle || !form"
    color="primary"
  />
  <template v-else>
    <PageHeader
      :title="rolle.name"
      :description="beschreibung"
    >
      <Button
        color="secondary"
        class="flex items-center"
        @click="blende = 'kopieren'"
      >
        <DocumentDuplicateIcon class="size-5" />
        <span>Als neue Rolle kopieren</span>
      </Button>
    </PageHeader>

    <ValidateForm @submit="speichern()">
      <div class="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_300px]">
        <div class="flex min-w-0 flex-col gap-5">
          <Card title="Rolle">
            <div class="grid gap-x-3.5 gap-y-4 md:grid-cols-2">
              <BasicInput
                v-model="form.name"
                label="Name"
                required
                :maxlength="60"
              />
              <BasicSelect
                v-model="form.geltung"
                label="Gilt für"
                :disabled="rolle.fest || rolle.personen > 0"
                :options="geltungen.map(({ value, label }) => ({ value, label }))"
              />
              <BasicInput
                v-model="form.beschreibung"
                class="md:col-span-2"
                label="Wofür ist die Rolle?"
                :maxlength="200"
              />
            </div>
          </Card>

          <Card
            title="Rechte"
            description="Bearbeiten schließt Ansehen ein. Die Häkchen darunter sind zusätzliche Rechte."
          >
            <RechteTabelle
              v-model="rechte"
              :plattform="form.geltung === 'PLATTFORM'"
            />
          </Card>
        </div>

        <div class="flex min-w-0 flex-col gap-5">
          <RollenMenue
            :rechte="rechte"
            :geltung="form.geltung"
          />

          <Card title="Personen mit dieser Rolle">
            <ul
              v-if="rolle.vergaben.length > 0"
              class="flex flex-col gap-3"
            >
              <li
                v-for="{ id, accountId, person, giltFuer } in rolle.vergaben"
                :key="id"
              >
                <RouterLink
                  :to="{ name: 'Verwaltung Accountdetails', params: { accountId } }"
                  class="flex items-center gap-[11px]"
                >
                  <UserLogo
                    :name="`${person.firstname} ${person.lastname}`"
                    :photo-id="person.photoId"
                    css-classes="size-[34px] shrink-0"
                  />
                  <span class="min-w-0">
                    <span class="block font-medium">{{ person.firstname }} {{ person.lastname }}</span>
                    <span class="block text-sm text-slate-600 dark:text-gray-400">{{ giltFuer }}</span>
                  </span>
                </RouterLink>
              </li>
            </ul>
            <p
              v-else
              class="mb-0 text-slate-600 dark:text-gray-400"
            >
              Noch niemand.
            </p>
            <p
              v-if="rolle.personen > rolle.vergaben.length"
              class="mb-0 mt-3 text-slate-600 dark:text-gray-400"
            >
              Insgesamt {{ rolle.personen }} Personen
            </p>
            <Button
              color="secondary"
              class="mt-4 flex items-center justify-center"
              full
              @click="blende = 'vergeben'"
            >
              <PlusIcon class="size-5" />
              <span>Person hinzufügen</span>
            </Button>
          </Card>

          <Card title="Rolle löschen">
            <p class="mb-3 text-slate-600 dark:text-gray-400">
              {{
                rolle.fest
                  ? 'Diese Rolle bekommen neue Anfragen, sie bleibt bestehen.'
                  : 'Geht erst, wenn niemand mehr die Rolle hat.'
              }}
            </p>
            <ConfirmDialog
              title="Rolle löschen?"
              :description="`Die Rolle „${rolle.name}“ gibt es danach nicht mehr. Das lässt sich nicht rückgängig machen.`"
              action="Rolle löschen"
              @confirm="loeschen()"
            >
              <Button
                color="danger-outline"
                class="flex items-center"
                :disabled="loescht || rolle.fest || rolle.personen > 0"
              >
                <TrashIcon class="size-5" />
                <span>Rolle löschen</span>
              </Button>
            </ConfirmDialog>
          </Card>
        </div>
      </div>
      <SaveBar
        :dirty="dirty"
        :saving="isPending"
        @discard="reset"
      />
    </ValidateForm>

    <RolleVergeben
      v-if="blende === 'vergeben'"
      :rolle-id="rolle.id"
      @close="blende = undefined"
    />
    <RolleAnlegen
      v-if="blende === 'kopieren'"
      :vorlage="rolle"
      @close="blende = undefined"
    />
  </template>
</template>
