<script setup lang="ts">
import { PencilSquareIcon } from '@heroicons/vue/24/outline'

import { apiClient } from '@/api'
import KleinerSchalter from '@/components/BasicInputs/KleinerSchalter.vue'
import Button from '@/components/UIComponents/Button.vue'
import Loading from '@/components/UIComponents/Loading.vue'
import { useSpeichern } from '@/composables/useSpeichern'
import { anlaesse, type MailAnlass } from '@codeanker/api'
import EmailsRahmen from './EmailsRahmen.vue'
import { useAutomatische } from './useAutomatische'

const { veranstaltungId, data } = useAutomatische()
const { mutate: schalte, isPending, variables } = useSpeichern(
  (input: { anlass: MailAnlass; aktiv: boolean }) =>
    apiClient.email.automatischPatch.mutate({ veranstaltungId: veranstaltungId.value, ...input }),
  {
    laedt: [['email', 'automatische']],
    erfolg: (_, { anlass, aktiv }) => `„${anlaesse[anlass].label}“ ist ${aktiv ? 'eingeschaltet' : 'abgeschaltet'}.`,
    fehler: 'Die Einstellung konnte nicht gespeichert werden.',
  }
)
</script>

<template>
  <EmailsRahmen beschreibung="Diese E-Mails gehen von selbst raus. Texte und Aussehen kannst du ändern.">
    <Loading v-if="!data" />
    <table
      v-else
      class="w-full [&_td]:px-2.5 [&_td]:py-3 [&_tbody_tr:nth-child(even)]:bg-slate-50 dark:[&_tbody_tr:nth-child(even)]:bg-slate-800"
    >
      <thead>
        <tr class="border-b-2 border-slate-300 text-left dark:border-gray-700 [&>th]:px-2.5 [&>th]:py-3.5 [&>th]:font-semibold">
          <th scope="col">Anlass</th>
          <th
            scope="col"
            class="max-md:hidden md:w-1/6"
          >
            Geht an
          </th>
          <th
            scope="col"
            class="md:w-1/6"
          >
            Aktiv
          </th>
          <th
            scope="col"
            class="w-px"
          >
            <span class="sr-only">Text</span>
          </th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="{ anlass, aktiv } in data.mails"
          :key="anlass"
        >
          <td>
            <span class="block font-medium">{{ anlaesse[anlass].label }}</span>
            <span class="block text-sm text-slate-600 dark:text-gray-400"
              >{{ anlaesse[anlass].text }}<span class="md:hidden">. An: {{ anlaesse[anlass].gehtAn }}</span></span
            >
          </td>
          <td class="max-md:hidden">{{ anlaesse[anlass].gehtAn }}</td>
          <td>
            <KleinerSchalter
              :model-value="isPending && variables?.anlass === anlass ? variables.aktiv : aktiv"
              :label="`E-Mail „${anlaesse[anlass].label}“ senden`"
              :disabled="!data.darfAendern || isPending"
              @update:model-value="(neu) => schalte({ anlass, aktiv: neu })"
            />
          </td>
          <td>
            <Button
              color="outline"
              class="flex items-center whitespace-nowrap"
              :aria-label="`Text der E-Mail „${anlaesse[anlass].label}“ ${data.darfAendern ? 'ändern' : 'ansehen'}`"
              :to="{ name: 'E-Mail Text', params: { veranstaltungId, anlass: anlass.toLowerCase() } }"
            >
              <PencilSquareIcon class="size-5" />
              <span class="max-md:hidden">{{ data.darfAendern ? 'Text ändern' : 'Text ansehen' }}</span>
            </Button>
          </td>
        </tr>
      </tbody>
    </table>
  </EmailsRahmen>
</template>
