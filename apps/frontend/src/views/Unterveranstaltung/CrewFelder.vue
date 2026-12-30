<script setup lang="ts">
import { EllipsisHorizontalIcon, LockClosedIcon, PlusIcon } from '@heroicons/vue/24/outline'
import { ref } from 'vue'

import FeldFormular from '@/components/CustomFields/FeldFormular.vue'
import type { Feld, FeldForm } from '@/components/CustomFields/feldForm'
import ActionMenu from '@/components/UIComponents/ActionMenu.vue'
import Badge from '@/components/UIComponents/Badge.vue'
import Button from '@/components/UIComponents/Button.vue'
import ConfirmDialog from '@/components/UIComponents/ConfirmDialog.vue'
import Loading from '@/components/UIComponents/Loading.vue'
import { useAusschreibungFelder } from '@/composables/useAusschreibungFelder'
import { CustomFieldTypeMapping } from '@codeanker/api'

/** Fragen im Formular der Crew. Links die Liste, rechts das geöffnete Feld. */
const { felder, eigeneFelder, feste, save, remove, order } = useAusschreibungFelder()
const offen = ref<{ key: string; feld?: Feld }>()
let zaehler = 0
const oeffnen = (feld?: Feld) => (offen.value = { key: feld?.id ?? `neu-${zaehler++}`, feld })

function speichern(form: FeldForm) {
  save.mutate({ fieldId: offen.value?.feld?.id, form }, { onSuccess: () => (offen.value = undefined) })
}

const loeschen = ref<Feld>()
const loeschenOffen = ref(false)
function loeschenFragen(feld?: Feld) {
  loeschen.value = feld
  loeschenOffen.value = true
}
function entfernen() {
  const id = loeschen.value?.id
  if (!id) return
  remove.mutate(id, { onSuccess: () => offen.value?.feld?.id === id && (offen.value = undefined) })
}

function verschiebe(index: number, ziel: number) {
  const ids = eigeneFelder.value.map(({ id }) => id)
  ids.splice(ziel, 0, ...ids.splice(index, 1))
  order.mutate(ids)
}
const aktionen = (feld: Feld, index: number) => [
  { name: 'Bearbeiten', onSelect: () => oeffnen(feld) },
  ...(index > 0 ? [{ name: 'Nach oben', onSelect: () => verschiebe(index, index - 1) }] : []),
  ...(index < eigeneFelder.value.length - 1 ? [{ name: 'Nach unten', onSelect: () => verschiebe(index, index + 1) }] : []),
  { name: 'Löschen', danger: true, onSelect: () => loeschenFragen(feld) },
]
</script>

<template>
  <div
    class="grid grid-cols-1 items-start gap-5"
    :class="{ 'xl:grid-cols-[minmax(0,1fr)_300px]': offen }"
  >
    <div class="min-w-0">
      <div class="mb-6 flex flex-col justify-between gap-4 md:flex-row">
        <p class="mb-0 max-w-md text-slate-600 dark:text-gray-400">
          So fragt das Formular der Crew. Felder mit „Nur Crew“ sehen Gliederungen nicht.
        </p>
        <Button
          class="flex shrink-0 items-center self-start"
          @click="oeffnen()"
        >
          <PlusIcon class="size-5" />
          <span>Neues Feld</span>
        </Button>
      </div>
      <Loading v-if="!felder" />
      <div
        v-else
        class="overflow-x-auto"
      >
        <table class="w-full">
          <thead>
            <tr class="border-b-2 border-slate-300 text-left dark:border-gray-700">
              <th
                v-for="spalte in ['Feld', 'Feldtyp', 'Pflicht', 'Gilt für']"
                :key="spalte"
                class="whitespace-nowrap px-2.5 py-3.5 font-semibold"
              >
                {{ spalte }}
              </th>
              <th><span class="sr-only">Aktionen</span></th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="{ name, typ, pflicht, nurCrew } in feste"
              :key="name"
              class="h-[52px] even:bg-slate-50 dark:even:bg-slate-800"
            >
              <th class="px-2.5 text-left font-semibold">{{ name }}</th>
              <td class="px-2.5">{{ typ }}</td>
              <td class="px-2.5">{{ pflicht }}</td>
              <td class="whitespace-nowrap px-2.5">
                <Badge
                  :color="nurCrew ? 'warning' : 'muted'"
                  :text="nurCrew ? 'Fest bei Crew' : 'Alle Ausschreibungen'"
                />
              </td>
              <td class="px-2 text-right">
                <span
                  class="inline-flex p-2 text-slate-600 dark:text-gray-400"
                  title="Dieses Feld lässt sich hier nicht ändern"
                >
                  <LockClosedIcon
                    class="size-[18px]"
                    aria-hidden="true"
                  />
                  <span class="sr-only">Gesperrt</span>
                </span>
              </td>
            </tr>
            <tr
              v-for="(feld, index) in eigeneFelder"
              :key="feld.id"
              class="h-[52px]"
              :class="
                offen?.feld?.id === feld.id
                  ? 'bg-primary-100 dark:bg-primary-950'
                  : (feste.length + index) % 2 === 1 && 'bg-slate-50 dark:bg-slate-800'
              "
            >
              <th class="px-2.5 text-left font-semibold">
                <button
                  type="button"
                  class="py-2 text-left font-semibold hover:underline"
                  :aria-pressed="offen?.feld?.id === feld.id"
                  @click="oeffnen(feld)"
                >
                  {{ feld.name }}
                </button>
              </th>
              <td class="px-2.5">{{ CustomFieldTypeMapping[feld.type].human }}</td>
              <td class="px-2.5">{{ feld.required ? 'Ja' : 'Nein' }}</td>
              <td class="whitespace-nowrap px-2.5">
                <Badge
                  color="secondary"
                  text="Nur Crew"
                />
              </td>
              <td class="px-2 text-right">
                <ActionMenu :items="aktionen(feld, index)">
                  <button
                    type="button"
                    class="inline-flex rounded-lg p-2 hover:bg-gray-100 dark:hover:bg-gray-700"
                    :aria-label="`Aktionen für ${feld.name}`"
                  >
                    <EllipsisHorizontalIcon class="size-5" />
                  </button>
                </ActionMenu>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- Auf schmalen Bildschirmen steht das Formular über der Liste, sonst öffnet es sich außer Sicht -->
    <section
      v-if="offen"
      class="order-first flex flex-col overflow-hidden rounded-xl border border-gray-200 dark:border-gray-700 xl:order-none"
      aria-labelledby="feld-titel"
    >
      <h2
        id="feld-titel"
        class="mb-0 px-5 pb-2.5 pt-5 text-[16px] font-semibold"
      >
        {{ offen.feld ? 'Feld bearbeiten' : 'Neues Feld' }}
      </h2>
      <FeldFormular
        :key="offen.key"
        crew
        :feld="offen.feld"
        :saving="save.isPending.value"
        @save="speichern"
        @remove="loeschenFragen(offen.feld)"
      />
    </section>
  </div>

  <ConfirmDialog
    v-model:open="loeschenOffen"
    :title="`Feld ${loeschen?.name ?? ''} löschen?`"
    description="Die Antworten auf diese Frage gehen in allen Anmeldungen verloren."
    action="Löschen"
    @confirm="entfernen"
  />
</template>
