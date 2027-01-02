<script setup lang="ts">
import { TrashIcon } from '@heroicons/vue/24/outline'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { computed, ref } from 'vue'
import { toast } from 'vue-sonner'

import { apiClient } from '@/api'
import BasicEditor from '@/components/BasicInputs/BasicEditor.vue'
import Button from '@/components/UIComponents/Button.vue'
import Card from '@/components/UIComponents/Card.vue'
import SanitizedHtml from '@/components/UIComponents/SanitizedHtml.vue'
import UserLogo from '@/components/UIComponents/UserLogo.vue'
import { activityText } from '@/helpers/activityText'
import { dayjs } from '@codeanker/helpers'

const props = defineProps<{ anmeldungId: string }>()

const queryClient = useQueryClient()
const queryKey = ['anmeldung', 'verlauf', computed(() => props.anmeldungId)]
const { data: verlauf } = useQuery({
  queryKey,
  queryFn: () => apiClient.anmeldung.verlauf.query({ anmeldungId: props.anmeldungId }),
})
const onSettled = () => queryClient.invalidateQueries({ queryKey: ['anmeldung', 'verlauf'] })

const text = ref('')
const leer = computed(() => text.value.replace(/<[^>]*>/g, '').trim() === '')

const { mutate: speichern, isPending } = useMutation({
  mutationFn: () => apiClient.anmeldung.notizCreate.mutate({ anmeldungId: props.anmeldungId, text: text.value }),
  onSuccess: () => (text.value = ''),
  onError: () => toast.error('Die Notiz konnte nicht gespeichert werden.'),
  onSettled,
})

const { mutate: loeschen } = useMutation({
  mutationFn: (id: string) => apiClient.anmeldung.notizRemove.mutate({ id }),
  onError: () => toast.error('Die Notiz konnte nicht gelöscht werden.'),
  onSettled,
})

const fullName = (person: { firstname: string; lastname: string } | null) =>
  person ? `${person.firstname} ${person.lastname}` : 'System'
</script>

<template>
  <Card title="Verlauf">
    <form @submit.prevent="speichern()">
      <BasicEditor
        v-model="text"
        label="Interne Notiz"
        disable-validation
        compact
      />
      <div class="mt-3 flex flex-wrap items-center justify-between gap-3">
        <span class="text-sm text-gray-600 dark:text-gray-400">Teilnehmende sehen Notizen nicht.</span>
        <Button
          type="submit"
          color="secondary"
          :disabled="leer || isPending"
          >Notiz speichern</Button
        >
      </div>
    </form>

    <ol class="mt-5 flex flex-col gap-4">
      <li
        v-for="eintrag in verlauf"
        :key="eintrag.id"
        class="flex items-start gap-3"
      >
        <UserLogo
          :name="fullName(eintrag.person)"
          css-classes="size-8 shrink-0"
        />
        <div class="min-w-0 grow pt-1">
          <p class="mb-0">
            <strong class="font-semibold">{{ fullName(eintrag.person) }}</strong
            >: {{ eintrag.art === 'notiz' ? 'Notiz' : activityText(eintrag.description) }}
          </p>
          <SanitizedHtml
            v-if="eintrag.art === 'notiz'"
            class="prose mt-1 max-w-none break-words rounded-lg bg-gray-50 px-3 py-2 dark:prose-invert dark:bg-gray-900"
            :html="eintrag.text"
          />
        </div>
        <time
          class="shrink-0 pt-1 text-sm text-gray-600 dark:text-gray-400"
          :datetime="eintrag.createdAt.toISOString()"
          >{{ dayjs(eintrag.createdAt).format('D. MMM, HH:mm') }}</time
        >
        <button
          v-if="eintrag.art === 'notiz' && eintrag.eigene"
          type="button"
          class="pt-1 text-gray-600 hover:text-red-700 dark:hover:text-red-400"
          aria-label="Notiz löschen"
          @click="loeschen(eintrag.id)"
        >
          <TrashIcon class="size-5" />
        </button>
      </li>
    </ol>
  </Card>
</template>
