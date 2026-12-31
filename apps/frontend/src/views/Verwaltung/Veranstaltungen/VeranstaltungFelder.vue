<script setup lang="ts">
import { DocumentDuplicateIcon, PlusIcon, XMarkIcon } from '@heroicons/vue/24/outline'
import { useQuery } from '@tanstack/vue-query'
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'

import { apiClient } from '@/api'
import FelderListe from '@/components/CustomFields/FelderListe.vue'
import FeldFormular from '@/components/CustomFields/FeldFormular.vue'
import type { Feld, FeldForm } from '@/components/CustomFields/feldForm'
import ActionMenu from '@/components/UIComponents/ActionMenu.vue'
import Button from '@/components/UIComponents/Button.vue'
import ConfirmDialog from '@/components/UIComponents/ConfirmDialog.vue'
import Loading from '@/components/UIComponents/Loading.vue'
import PageHeader from '@/components/UIComponents/PageHeader.vue'
import { felderKey, useFelder } from '@/composables/useFelder'

const route = useRoute()
const veranstaltungId = computed(() => route.params.veranstaltungId as string)

const { data: felder } = useQuery({
  queryKey: [felderKey, 'veranstaltung', veranstaltungId],
  queryFn: () => apiClient.customFields.list.query({ entity: 'veranstaltung', entityId: veranstaltungId.value }),
})
const { data: vorlagen } = useQuery({
  queryKey: [felderKey, 'vorlagen'],
  queryFn: () => apiClient.customFields.listTemplates.query(),
  staleTime: Infinity,
})

const { save, remove, order } = useFelder('veranstaltung', veranstaltungId)

/** Das Formular daneben. Der Schlüssel sorgt dafür, dass jede Auswahl ein frisches Formular öffnet. */
const offen = ref<{ key: string; feld?: Partial<Feld> }>()
let zaehler = 0
const oeffnen = (feld?: Partial<Feld>) => (offen.value = { key: feld?.id ?? `neu-${zaehler++}`, feld })

const vorlagenMenue = computed(() =>
  Object.values(vorlagen.value ?? {}).map(({ name, description, type, options }) => ({
    name,
    onSelect: () => oeffnen({ name, description, type, options: [...((options as string[] | undefined) ?? [])] }),
  }))
)

function speichern(form: FeldForm) {
  save.mutate({ fieldId: offen.value?.feld?.id, form }, { onSuccess: () => (offen.value = undefined) })
}

const loeschen = ref<Partial<Feld>>()
const loeschenOffen = ref(false)
function loeschenFragen(feld?: Partial<Feld>) {
  loeschen.value = feld
  loeschenOffen.value = true
}
function entfernen() {
  const id = loeschen.value?.id
  if (!id) return
  remove.mutate(id, {
    onSuccess: () => {
      if (offen.value?.feld?.id === id) offen.value = undefined
    },
  })
}
</script>

<template>
  <PageHeader
    title="Felder"
    description="Zusätzliche Fragen im Anmeldeformular aller Gliederungen. Die Reihenfolge änderst du durch Ziehen."
  >
    <ActionMenu :items="vorlagenMenue">
      <Button
        color="secondary"
        class="flex items-center"
      >
        <DocumentDuplicateIcon class="size-5" />
        <span>Vorlage nutzen</span>
      </Button>
    </ActionMenu>
    <Button
      class="flex items-center"
      @click="oeffnen()"
    >
      <PlusIcon class="size-5" />
      <span>Neues Feld</span>
    </Button>
  </PageHeader>

  <Loading
    v-if="!felder"
    color="primary"
  />
  <div
    v-else
    class="grid grid-cols-1 items-start gap-5"
    :class="{ 'xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]': offen }"
  >
    <FelderListe
      v-if="felder.length > 0"
      :felder="felder"
      :aktiv-id="offen?.feld?.id"
      :class="{ 'max-w-3xl': !offen }"
      @open="oeffnen"
      @remove="loeschenFragen"
      @order="order.mutate($event)"
    />
    <p
      v-else
      class="mb-0 text-gray-600 dark:text-gray-400"
    >
      Noch keine Felder angelegt.
    </p>
    <!-- Auf schmalen Bildschirmen steht das Formular über der Liste, sonst öffnet es sich außer Sicht -->
    <section
      v-if="offen"
      class="order-first flex flex-col overflow-hidden rounded-xl border border-gray-200 dark:border-gray-700 xl:order-none"
      aria-labelledby="feld-titel"
    >
      <div class="flex items-center justify-between gap-3 px-5 pb-3 pt-4">
        <h2
          id="feld-titel"
          class="mb-0 text-base font-semibold"
        >
          {{ offen.feld?.id ? 'Feld bearbeiten' : 'Neues Feld' }}
        </h2>
        <button
          type="button"
          class="rounded-lg border border-gray-200 p-2 hover:bg-gray-50 dark:border-gray-700 dark:hover:bg-gray-800"
          aria-label="Schließen"
          @click="offen = undefined"
        >
          <XMarkIcon class="size-4" />
        </button>
      </div>
      <FeldFormular
        :key="offen.key"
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
