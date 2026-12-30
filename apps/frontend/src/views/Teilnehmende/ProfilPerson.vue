<script setup lang="ts">
import { ArrowUpTrayIcon, TrashIcon } from '@heroicons/vue/24/outline'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { toast } from 'vue-sonner'

import { apiClient } from '@/api'
import AddressFields from '@/components/BasicInputs/AddressFields.vue'
import Stammdaten from '@/components/forms/anmeldung/Stammdaten.vue'
import FormContactGeneral from '@/components/forms/person/FormContactGeneral.vue'
import FormEssgewohnheitGeneral from '@/components/forms/person/FormEssgewohnheitGeneral.vue'
import GliederungFeld from '@/components/forms/person/GliederungFeld.vue'
import NotfallkontaktTabelle from '@/components/forms/person/NotfallkontaktTabelle.vue'
import { formToPatch, personToForm } from '@/components/forms/person/personForm'
import AvatarEditModal from '@/components/UIComponents/AvatarEditModal.vue'
import Button from '@/components/UIComponents/Button.vue'
import Card from '@/components/UIComponents/Card.vue'
import ConfirmDialog from '@/components/UIComponents/ConfirmDialog.vue'
import SaveBar from '@/components/UIComponents/SaveBar.vue'
import { useFormDraft } from '@/composables/useFormDraft'
import { errorMessage } from '@/composables/useVeranstaltungPatch'
import { ValidateForm } from '@codeanker/validation'

const props = defineProps<{
  personId: string
  istSelbst: boolean
  loeschbar: boolean
}>()

const router = useRouter()
const queryClient = useQueryClient()

const { data: person } = useQuery({
  queryKey: ['person', 'get', props.personId],
  queryFn: () => apiClient.person.get.query({ id: props.personId }),
})
const { form, dirty, reset } = useFormDraft(person, personToForm)

// Name und Foto stehen auch auf den Tickets
const refresh = () =>
  Promise.all([
    queryClient.invalidateQueries({ queryKey: ['person'] }),
    queryClient.invalidateQueries({ queryKey: ['anmeldung'] }),
  ])

const { mutate: speichern, isPending } = useMutation({
  mutationFn: () =>
    apiClient.person.patch.mutate({
      id: props.personId,
      data: formToPatch(form.value!, ['person', 'kontakt', 'notfall', 'verpflegung']),
    }),
  onSuccess: async () => {
    await refresh()
    reset()
    toast.success('Änderungen gespeichert')
  },
  onError: (error) => toast.error(errorMessage(error, 'Die Änderungen konnten nicht gespeichert werden.')),
})

const { data: foto } = useQuery({
  queryKey: ['file', 'url', computed(() => person.value?.photoId)],
  queryFn: () => apiClient.file.fileGetUrl.query({ id: person.value!.photoId, personId: props.personId }),
  enabled: computed(() => !!person.value?.photoId),
})
const fotoModal = ref<InstanceType<typeof AvatarEditModal>>()

const { mutate: loeschen } = useMutation({
  mutationFn: () => apiClient.person.eigeneRemove.mutate({ id: props.personId }),
  onSuccess: async () => {
    reset()
    await router.push({ name: 'Profil' })
    await refresh()
  },
  onError: (error) => toast.error(errorMessage(error, 'Die Person konnte nicht gelöscht werden.')),
})
</script>

<template>
  <div class="min-w-0">
    <ValidateForm
      v-if="person && form"
      class="flex flex-col gap-5"
      @submit="speichern()"
    >
      <Card :title="`${person.firstname} ${person.lastname}`">
        <template
          v-if="loeschbar"
          #aside
        >
          <ConfirmDialog
            :title="`${person.firstname} löschen?`"
            description="Alle Angaben zu dieser Person werden gelöscht."
            action="Löschen"
            @confirm="loeschen()"
          >
            <Button
              color="danger-outline"
              class="flex items-center"
            >
              <TrashIcon class="size-[18px]" />
              <span>Löschen</span>
            </Button>
          </ConfirmDialog>
        </template>
        <div class="mb-5 flex items-center gap-[18px]">
          <div
            class="flex h-[104px] w-[84px] shrink-0 items-center justify-center overflow-hidden rounded-[10px] bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-gray-400"
          >
            <img
              v-if="person.photoId && foto"
              :src="foto"
              :alt="`Foto von ${person.firstname}`"
              class="size-full object-cover"
            />
            <template v-else>Foto</template>
          </div>
          <div class="flex flex-col items-start gap-2">
            <p class="mb-0 text-slate-600 dark:text-gray-400">
              Das Team erkennt {{ istSelbst ? 'dich' : person.firstname }} damit bei der Ankunft.
            </p>
            <Button
              color="outline"
              class="flex items-center"
              @click="fotoModal?.open()"
            >
              <ArrowUpTrayIcon class="size-[18px]" />
              <span>{{ person.photoId ? 'Foto ändern' : 'Foto hochladen' }}</span>
            </Button>
          </div>
        </div>
        <div class="flex flex-col gap-5">
          <Stammdaten
            v-model="form.stammdaten"
            :geburtsdatum-optional="istSelbst"
          />
          <GliederungFeld v-model="form.gliederung" />
          <AddressFields
            v-model="form.address"
            optional
          />
        </div>
      </Card>
      <Card
        title="Kontakt"
        description="Hierhin gehen Nachrichten zur Anmeldung"
      >
        <FormContactGeneral v-model="form.kontakt" />
      </Card>
      <Card title="Verpflegung">
        <FormEssgewohnheitGeneral v-model="form.essen" />
      </Card>
      <NotfallkontaktTabelle v-model="form.notfall.personen" />
      <SaveBar
        :dirty="dirty"
        :saving="isPending"
        class="!mt-0"
        @discard="reset"
      />
    </ValidateForm>
    <AvatarEditModal
      v-if="person"
      ref="fotoModal"
      :person-id="person.id"
      :show-remove="!!person.photoId"
      @uploaded="refresh"
      @deleted="refresh"
    />
  </div>
</template>
