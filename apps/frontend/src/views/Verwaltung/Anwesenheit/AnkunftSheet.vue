<script setup lang="ts">
import { PhoneIcon } from '@heroicons/vue/24/outline'
import { ref, watch } from 'vue'

import Zeitfeld from '@/components/BasicInputs/Zeitfeld.vue'
import Button from '@/components/UIComponents/Button.vue'
import Sheet from '@/components/UIComponents/Sheet.vue'
import { vollerName, type Person } from './anwesenheit'

const props = defineProps<{ person?: Person; veranstaltungId: string; saving: boolean }>()
const emit = defineEmits<{ save: [kommtGegen: string | null] }>()
const open = defineModel<boolean>('open', { required: true })

const zeit = ref('')
watch(open, () => (zeit.value = props.person?.kommtGegen ?? ''), { immediate: true })
</script>

<template>
  <Sheet
    v-model:open="open"
    :title="person ? vollerName(person) : ''"
    :description="person?.gruppe.name"
  >
    <form
      v-if="person"
      class="flex min-h-0 grow flex-col"
      @submit.prevent="emit('save', zeit || null)"
    >
      <div class="flex grow flex-col gap-6 overflow-y-auto px-7 pb-6">
        <div>
          <label
            for="kommt-gegen"
            class="mb-1.5 block font-medium"
            >Kommt gegen</label
          >
          <Zeitfeld
            id="kommt-gegen"
            v-model="zeit"
            data-breite="zahl"
            aria-describedby="kommt-gegen-hinweis"
          />
          <p
            id="kommt-gegen-hinweis"
            class="mb-0 mt-1.5 text-sm text-slate-600 dark:text-gray-400"
          >
            Für Personen, die später anreisen. Leer lassen, wenn nichts angekündigt ist.
          </p>
        </div>
        <section>
          <h3 class="mb-2 text-base font-semibold">Notfallkontakte</h3>
          <ul v-if="person.person.notfallkontakte.length > 0">
            <li
              v-for="kontakt in person.person.notfallkontakte"
              :key="kontakt.id"
              class="flex items-center justify-between gap-3 border-t border-gray-200 py-3 dark:border-gray-700"
            >
              <span>{{ kontakt.firstname }} {{ kontakt.lastname }}</span>
              <a
                :href="`tel:${kontakt.telefon.replaceAll(' ', '')}`"
                class="inline-flex items-center gap-2 font-medium text-primary-700 dark:text-primary-400"
              >
                <PhoneIcon
                  class="size-4"
                  aria-hidden="true"
                />
                {{ kontakt.telefon }}
              </a>
            </li>
          </ul>
          <p
            v-else
            class="mb-0 text-slate-600 dark:text-gray-400"
          >
            Kein Notfallkontakt hinterlegt.
          </p>
        </section>
        <router-link
          :to="{ name: 'Verwaltung Veranstaltung Anmeldung', params: { veranstaltungId, anmeldungId: person.id } }"
          class="font-medium text-primary-700 hover:underline dark:text-primary-400"
        >
          Anmeldung öffnen
        </router-link>
      </div>
      <div class="flex justify-end gap-2 border-t border-gray-200 px-7 py-4 dark:border-gray-700">
        <Button
          color="outline"
          @click="open = false"
          >Abbrechen</Button
        >
        <Button
          type="submit"
          :disabled="saving"
          >Speichern</Button
        >
      </div>
    </form>
  </Sheet>
</template>
