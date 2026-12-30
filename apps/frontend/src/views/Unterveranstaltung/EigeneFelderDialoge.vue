<script setup lang="ts">
import { ref } from 'vue'

import FelderListe from '@/components/CustomFields/FelderListe.vue'
import FeldFormular from '@/components/CustomFields/FeldFormular.vue'
import type { Feld, FeldForm } from '@/components/CustomFields/feldForm'
import ConfirmDialog from '@/components/UIComponents/ConfirmDialog.vue'
import Sheet from '@/components/UIComponents/Sheet.vue'
import { useAusschreibungFelder } from '@/composables/useAusschreibungFelder'

/** Anlegen, Ändern, Sortieren und Löschen der eigenen Felder einer Ausschreibung */
const { eigeneFelder, save, remove, order } = useAusschreibungFelder()

const formularOffen = ref(false)
const reihenfolgeOffen = ref(false)
const loeschenOffen = ref(false)
const auswahl = ref<Feld>()

function oeffnen(feldId?: string) {
  auswahl.value = eigeneFelder.value.find((feld) => feld.id === feldId)
  reihenfolgeOffen.value = false
  formularOffen.value = true
}

function speichern(form: FeldForm) {
  save.mutate({ fieldId: auswahl.value?.id, form }, { onSuccess: () => (formularOffen.value = false) })
}

function loeschenFragen(feld?: Feld) {
  auswahl.value = feld
  loeschenOffen.value = true
}

function entfernen() {
  if (auswahl.value) remove.mutate(auswahl.value.id, { onSuccess: () => (formularOffen.value = false) })
}

defineExpose({ oeffnen, sortieren: () => (reihenfolgeOffen.value = true) })
</script>

<template>
  <Sheet
    v-model:open="formularOffen"
    :title="auswahl ? 'Feld bearbeiten' : 'Eigenes Feld hinzufügen'"
    description="Gilt nur für diese Ausschreibung"
  >
    <FeldFormular
      :feld="auswahl"
      :saving="save.isPending.value"
      @save="speichern"
      @remove="loeschenFragen(auswahl)"
    />
  </Sheet>
  <Sheet
    v-model:open="reihenfolgeOffen"
    title="Reihenfolge ändern"
    description="Eigene Felder stehen im Formular immer nach denen vom Landesverband."
  >
    <div class="overflow-y-auto px-7 pb-7">
      <FelderListe
        :felder="eigeneFelder"
        @open="oeffnen($event.id)"
        @remove="loeschenFragen"
        @order="order.mutate($event)"
      />
    </div>
  </Sheet>
  <ConfirmDialog
    v-model:open="loeschenOffen"
    :title="`Feld ${auswahl?.name ?? ''} löschen?`"
    description="Die Antworten auf diese Frage gehen in allen Anmeldungen verloren."
    action="Löschen"
    @confirm="entfernen"
  />
</template>
