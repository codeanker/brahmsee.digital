<script setup lang="ts">
import { InformationCircleIcon, LinkIcon } from '@heroicons/vue/24/outline'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { computed, ref, watch } from 'vue'
import { toast } from 'vue-sonner'

import { apiClient } from '@/api'
import BasicInput from '@/components/BasicInputs/BasicInput.vue'
import BasicSelect from '@/components/BasicInputs/BasicSelect.vue'
import Button from '@/components/UIComponents/Button.vue'
import CopyField from '@/components/UIComponents/CopyField.vue'
import Sheet from '@/components/UIComponents/Sheet.vue'
import { dayjs } from '@codeanker/helpers'
import { ValidateForm } from '@codeanker/validation'

const props = defineProps<{
  veranstaltungId: string
  hostname?: string
  /** Steht die Ausschreibung schon fest, lässt sie sich nicht mehr ändern */
  unterveranstaltungId?: string
}>()

const open = defineModel<boolean>('open', { required: true })

const queryClient = useQueryClient()
const { data: ausschreibungen } = useQuery({
  queryKey: ['unterveranstaltung', 'auswahl', () => props.veranstaltungId],
  queryFn: () => apiClient.veranstaltung.ausschreibungen.query({ veranstaltungId: props.veranstaltungId }),
})

const auswahl = ref<string>()
const comment = ref('')
const token = ref<string>()
watch(open, (value) => {
  if (!value) return
  auswahl.value = props.unterveranstaltungId
  comment.value = ''
  token.value = undefined
})

const ausschreibung = computed(() => ausschreibungen.value?.find(({ id }) => id === auswahl.value))
const optionen = computed(() =>
  (ausschreibungen.value ?? []).map(({ id, type, gliederung }) => ({
    value: id,
    label: type === 'CREW' ? `CREW (${gliederung.name})` : gliederung.name,
  }))
)

const hinweis = computed(() => {
  if (!ausschreibung.value) return undefined
  const { maxTeilnehmende, bestaetigt, meldeschluss } = ausschreibung.value
  const frei = Math.max(maxTeilnehmende - bestaetigt, 0)
  const plaetze = frei === 0 ? 'keine freien Plätze mehr' : frei === 1 ? 'noch 1 freien Platz' : `noch ${frei} freie Plätze`
  return `Die Ausschreibung hat ${plaetze}. Der Link umgeht die Platzgrenze und den Meldeschluss am ${dayjs(meldeschluss).format('D. MMMM')}.`
})

const { mutate: erstellen, isPending } = useMutation({
  mutationFn: () =>
    apiClient.anmeldungLink.create.mutate({ unterveranstaltungId: auswahl.value!, comment: comment.value.trim() }),
  onSuccess: async (accessToken) => {
    token.value = accessToken
    await queryClient.invalidateQueries({ queryKey: ['anmeldeLink'] })
  },
  onError: () => toast.error('Der Anmeldelink konnte nicht erstellt werden.'),
})

const url = computed(
  () => `https://${props.hostname ?? window.location.host}/ausschreibung/${auswahl.value}/anmeldung?token=${token.value}`
)
</script>

<template>
  <Sheet
    v-model:open="open"
    title="Anmeldelink erstellen"
    description="Der Link gilt für eine Anmeldung"
  >
    <div
      v-if="token"
      class="flex grow flex-col"
    >
      <div class="grow px-7">
        <p>Der Link ist erstellt. Schicke ihn der Person, die sich anmelden soll.</p>
        <CopyField
          label="Anmeldelink"
          :url="url"
        />
      </div>
      <div class="flex justify-end border-t border-gray-200 px-7 py-4 dark:border-gray-700">
        <Button @click="open = false">Fertig</Button>
      </div>
    </div>
    <ValidateForm
      v-else
      class="flex min-h-0 grow flex-col"
      @submit="erstellen"
    >
      <div class="felder flex min-h-0 grow flex-col gap-4 overflow-y-auto px-7 pb-5">
        <BasicSelect
          v-model="auswahl"
          label="Ausschreibung"
          :options="optionen"
          :disabled="unterveranstaltungId !== undefined"
          required
        />
        <div class="kurzes-feld">
          <BasicInput
            v-model="comment"
            label="Bemerkung"
            placeholder="z.B. Geschwisterkind, nachträglich"
          />
          <p class="mb-0 mt-1.5 text-sm text-gray-500 dark:text-gray-400">Nur intern sichtbar</p>
        </div>
        <p
          v-if="hinweis"
          class="mb-0 flex gap-3 rounded-lg bg-yellow-50 px-3.5 py-3 text-yellow-800 dark:bg-yellow-950 dark:text-yellow-300"
        >
          <InformationCircleIcon class="size-5 shrink-0" />
          {{ hinweis }}
        </p>
      </div>
      <div class="flex justify-end gap-2 border-t border-gray-200 px-7 py-4 dark:border-gray-700">
        <Button
          color="outline"
          @click="open = false"
          >Abbrechen</Button
        >
        <Button
          type="submit"
          class="flex items-center"
          :disabled="isPending"
        >
          <LinkIcon class="size-5" />
          <span>Link erstellen</span>
        </Button>
      </div>
    </ValidateForm>
  </Sheet>
</template>
