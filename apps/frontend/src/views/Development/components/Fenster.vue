<script setup lang="ts">
import { ref } from 'vue'

import BasicDatepicker from '@/components/BasicInputs/BasicDatepicker.vue'
import BasicInput from '@/components/BasicInputs/BasicInput.vue'
import BasicSelect from '@/components/BasicInputs/BasicSelect.vue'
import ZahlFeld from '@/components/BasicInputs/ZahlFeld.vue'
import AvatarEditModal from '@/components/UIComponents/AvatarEditModal.vue'
import Button from '@/components/UIComponents/Button.vue'
import ConfirmDialog from '@/components/UIComponents/ConfirmDialog.vue'
import DatenListe from '@/components/UIComponents/DatenListe.vue'
import Dialog from '@/components/UIComponents/Dialog.vue'
import FormDialog from '@/components/UIComponents/FormDialog.vue'
import FormSheet from '@/components/UIComponents/FormSheet.vue'
import Hinweis from '@/components/UIComponents/Hinweis.vue'
import MengenTabelle from '@/components/UIComponents/MengenTabelle.vue'
import Sheet from '@/components/UIComponents/Sheet.vue'
import ComponentPreview from './ComponentPreview.vue'

const offen = ref<'dialog' | 'form' | 'breit' | 'formsheet' | 'sheet'>()
const bild = ref<InstanceType<typeof AvatarEditModal>>()
const schliessen = () => (offen.value = undefined)

const name = ref('')
const ort = ref<string>()
const datum = ref<Date>()
const orte = ['Haus am See', 'Wälderhaus', 'Zeltplatz 1', 'Zeltplatz 2', 'Waldhütten'].map((text) => ({
  value: text,
  label: text,
}))
const raeume = ref([
  { name: 'Zimmer 1', plaetze: 4, weiblich: 2, maennlich: 0 },
  { name: 'Zimmer 2', plaetze: 6, weiblich: 0, maennlich: 3 },
])
</script>

<template>
  <ComponentPreview
    name="ConfirmDialog"
    description="Nur eine Frage, keine Felder. 448 px."
    props='color="danger | primary"'
  >
    <ConfirmDialog
      title="Zelt 7 löschen?"
      description="Die 10 Personen darin stehen danach wieder bei „Noch zu verteilen“."
      action="Löschen"
    >
      <Button color="danger-outline">Rückfrage öffnen</Button>
    </ConfirmDialog>
  </ComponentPreview>
  <ComponentPreview
    name="FormDialog"
    description="Der Normalfall für jedes Formular. 500 px, mit Tabelle, Mengen oder zwei Spalten 820 px."
    props="breit, saving, disabled, action, weiter, icon, Slot aktionen"
  >
    <div class="flex flex-wrap gap-2">
      <Button @click="offen = 'form'">Formular öffnen</Button>
      <Button
        color="secondary"
        @click="offen = 'breit'"
        >Breites Formular öffnen</Button
      >
    </div>
  </ComponentPreview>
  <ComponentPreview
    name="Dialog"
    description="Fenster ohne Formular, zum Beispiel zum Lesen oder Auswählen."
    props="schmal, formular, Slot aktionen"
  >
    <Button
      color="outline"
      @click="offen = 'dialog'"
      >Fenster öffnen</Button
    >
  </ComponentPreview>
  <ComponentPreview
    name="FormSheet, Sheet"
    description="Nur wenn man mehrere Einträge einer Liste oder eines Plans nacheinander bearbeitet. Ab 1536 px neben dem Inhalt."
    props="FormSheet mit Formular und Knöpfen, Sheet nur mit Inhalt"
  >
    <div class="flex flex-wrap gap-2">
      <Button
        color="outline"
        @click="offen = 'formsheet'"
        >Drawer mit Formular öffnen</Button
      >
      <Button
        color="outline"
        @click="offen = 'sheet'"
        >Drawer öffnen</Button
      >
    </div>
  </ComponentPreview>
  <ComponentPreview
    name="AvatarEditModal"
    description="Foto einer Person hochladen oder entfernen. Hier ohne Person, es wird nichts gespeichert."
    props="personId, showRemove"
  >
    <Button
      color="outline"
      @click="bild?.open()"
      >Bild auswählen</Button
    >
    <AvatarEditModal
      ref="bild"
      person-id=""
    />
  </ComponentPreview>

  <FormDialog
    v-if="offen === 'form'"
    title="Ort anlegen"
    description="Bis etwa acht Felder untereinander"
    @submit="schliessen"
    @close="schliessen"
  >
    <BasicInput
      v-model="name"
      label="Name"
      required
    />
    <div class="felder-zeile">
      <BasicSelect
        v-model="ort"
        label="Unterkunft"
        :options="orte"
        required
      />
      <BasicDatepicker
        v-model="datum"
        label="Ab"
      />
    </div>
  </FormDialog>
  <FormDialog
    v-if="offen === 'breit'"
    breit
    title="Zimmer verteilen"
    description="Tabelle, Mengen oder zwei Spalten"
    action="Unterbringen"
    @submit="schliessen"
    @close="schliessen"
  >
    <MengenTabelle label="Zimmer">
      <thead>
        <tr>
          <th scope="col">Zimmer</th>
          <th scope="col">Plätze</th>
          <th scope="col">Weiblich</th>
          <th scope="col">Männlich</th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="(raum, i) in raeume"
          :key="raum.name"
          :class="{ hinterlegt: i % 2 === 1 }"
        >
          <th scope="row">{{ raum.name }}</th>
          <td>{{ raum.plaetze }}</td>
          <td>
            <ZahlFeld
              v-model="raum.weiblich"
              :label="`${raum.name}, weiblich`"
            />
          </td>
          <td>
            <ZahlFeld
              v-model="raum.maennlich"
              :label="`${raum.name}, männlich`"
            />
          </td>
        </tr>
      </tbody>
    </MengenTabelle>
    <Hinweis art="gut">Alle Personen haben einen Platz.</Hinweis>
  </FormDialog>
  <Dialog
    v-if="offen === 'dialog'"
    title="Teilnahmebedingungen"
    schmal
    @close="schliessen"
  >
    <p class="mb-0">Ein Fenster ohne Knöpfe schließt über das Kreuz, mit Escape oder mit einem Klick daneben.</p>
  </Dialog>
  <FormSheet
    v-if="offen === 'formsheet'"
    title="Torge Hinrichs"
    description="Crew, angemeldet am 12. März"
    @submit="schliessen"
    @close="schliessen"
  >
    <BasicSelect
      v-model="ort"
      label="Unterkunft"
      :options="orte"
    />
    <BasicInput
      v-model="name"
      label="Bemerkung"
    />
  </FormSheet>
  <Sheet
    :open="offen === 'sheet'"
    title="Buchungen"
    description="Liste neben der Seite"
    @update:open="schliessen"
  >
    <div class="overflow-y-auto px-5 pb-6 sm:px-7">
      <DatenListe
        :daten="[
          { name: 'Bestellt', wert: '122 Stück' },
          { name: 'Ausgegeben', wert: '40 Stück' },
        ]"
      />
    </div>
  </Sheet>
</template>
