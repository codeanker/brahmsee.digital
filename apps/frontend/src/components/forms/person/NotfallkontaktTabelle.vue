<script setup lang="ts">
import { EllipsisHorizontalIcon, PlusIcon } from '@heroicons/vue/24/outline'
import { ref } from 'vue'

import BasicCheckbox from '@/components/BasicInputs/BasicCheckbox.vue'
import BasicInput from '@/components/BasicInputs/BasicInput.vue'
import BasicInputPhoneNumber from '@/components/BasicInputs/BasicInputPhoneNumber.vue'
import ActionMenu from '@/components/UIComponents/ActionMenu.vue'
import Button from '@/components/UIComponents/Button.vue'
import Card from '@/components/UIComponents/Card.vue'
import FormDialog from '@/components/UIComponents/FormDialog.vue'
import KartenTabelle from '@/components/UIComponents/KartenTabelle.vue'
import type { TKontaktSchema } from '@codeanker/api'

const kontakte = defineModel<TKontaktSchema[]>({ required: true })

/** Der Kontakt im Fenster. Ohne Index kommt er neu dazu. */
const offen = ref<{ index?: number; kontakt: TKontaktSchema }>()

function neu() {
  offen.value = { kontakt: { firstname: '', lastname: '', telefon: '', istErziehungsberechtigt: false } }
}

function uebernehmen() {
  if (!offen.value) return
  const { index, kontakt } = offen.value
  kontakte.value = index === undefined ? [...kontakte.value, kontakt] : kontakte.value.map((k, i) => (i === index ? kontakt : k))
  offen.value = undefined
}
</script>

<template>
  <Card title="Notfallkontakte">
    <template #aside>
      <Button
        color="outline"
        class="flex items-center"
        @click="neu"
      >
        <PlusIcon class="size-[18px]" />
        <span>Hinzufügen</span>
      </Button>
    </template>
    <KartenTabelle
      v-if="kontakte.length > 0"
      :spalten="[
        { name: 'Name', breite: '36%' },
        { name: 'Telefon', breite: '30%' },
        { name: 'Sorgeberechtigt', breite: '22%' },
        { name: 'Aktionen', versteckt: true },
      ]"
    >
      <tr
        v-for="(kontakt, index) in kontakte"
        :key="index"
      >
        <td>{{ kontakt.firstname }} {{ kontakt.lastname }}</td>
        <td>{{ kontakt.telefon }}</td>
        <td>{{ kontakt.istErziehungsberechtigt ? 'Ja' : 'Nein' }}</td>
        <td class="text-right">
          <ActionMenu
            :items="[
              { name: 'Bearbeiten', onSelect: () => (offen = { index, kontakt: { ...kontakt } }) },
              { name: 'Entfernen', danger: true, onSelect: () => (kontakte = kontakte.filter((k) => k !== kontakt)) },
            ]"
          >
            <button
              type="button"
              class="-my-1.5 rounded-md p-2 text-slate-600 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-gray-800"
              :aria-label="`Aktionen für ${kontakt.firstname} ${kontakt.lastname}`"
            >
              <EllipsisHorizontalIcon class="size-5" />
            </button>
          </ActionMenu>
        </td>
      </tr>
    </KartenTabelle>
    <p
      v-else
      class="mb-0 text-slate-600 dark:text-gray-400"
    >
      Wen sollen wir im Notfall anrufen? Trage mindestens eine Person ein.
    </p>

    <FormDialog
      v-if="offen"
      :title="offen.index === undefined ? 'Notfallkontakt hinzufügen' : 'Notfallkontakt bearbeiten'"
      action="Übernehmen"
      @submit="uebernehmen"
      @close="offen = undefined"
    >
      <BasicInput
        v-model="offen.kontakt.firstname"
        label="Vorname"
        required
      />
      <BasicInput
        v-model="offen.kontakt.lastname"
        label="Nachname"
        required
      />
      <BasicInputPhoneNumber
        v-model="offen.kontakt.telefon"
        label="Telefon"
        required
      />
      <BasicCheckbox
        v-model="offen.kontakt.istErziehungsberechtigt"
        label="Sorgeberechtigt"
      />
    </FormDialog>
  </Card>
</template>
