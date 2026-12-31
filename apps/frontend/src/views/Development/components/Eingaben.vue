<script setup lang="ts">
import { ref } from 'vue'
import { toast } from 'vue-sonner'

import AddressFields, { type IAddress } from '@/components/BasicInputs/AddressFields.vue'
import Auswahl from '@/components/BasicInputs/Auswahl.vue'
import BasicCheckbox from '@/components/BasicInputs/BasicCheckbox.vue'
import BasicCheckboxListe from '@/components/BasicInputs/BasicCheckboxListe.vue'
import BasicDatepicker from '@/components/BasicInputs/BasicDatepicker.vue'
import BasicDropdown from '@/components/BasicInputs/BasicDropdown.vue'
import BasicEditor from '@/components/BasicInputs/BasicEditor.vue'
import BasicInput from '@/components/BasicInputs/BasicInput.vue'
import BasicInputNumber from '@/components/BasicInputs/BasicInputNumber.vue'
import BasicInputPhoneNumber from '@/components/BasicInputs/BasicInputPhoneNumber.vue'
import BasicPassword from '@/components/BasicInputs/BasicPassword.vue'
import BasicRadio from '@/components/BasicInputs/BasicRadio.vue'
import BasicSelect from '@/components/BasicInputs/BasicSelect.vue'
import BasicSwitch from '@/components/BasicInputs/BasicSwitch.vue'
import BasicTextArea from '@/components/BasicInputs/BasicTextArea.vue'
import BasicTypeahead from '@/components/BasicInputs/BasicTypeahead.vue'
import BetragFeld from '@/components/BasicInputs/BetragFeld.vue'
import BildAuswahl from '@/components/BasicInputs/BildAuswahl.vue'
import GeldFeld from '@/components/BasicInputs/GeldFeld.vue'
import InputFileUploadArea from '@/components/BasicInputs/InputFileUploadArea.vue'
import MahlzeitenWahl from '@/components/BasicInputs/MahlzeitenWahl.vue'
import NaechteWahl from '@/components/BasicInputs/NaechteWahl.vue'
import ZahlFeld from '@/components/BasicInputs/ZahlFeld.vue'
import Zeitfeld from '@/components/BasicInputs/Zeitfeld.vue'
import Ziffernfeld from '@/components/BasicInputs/Ziffernfeld.vue'
import { kachel, zeichnungNamen, werte } from '@/components/oeffentlich/gestaltung'
import ComponentPreview from './ComponentPreview.vue'

const orte = ['Haus am See', 'Wälderhaus', 'Zeltplatz 1', 'Zeltplatz 2']
const tage = [new Date(2027, 3, 30), new Date(2027, 4, 1), new Date(2027, 4, 2)]
const mahlzeiten = tage.flatMap((date) =>
  (['FRUEHSTUECK', 'MITTAGESSEN', 'ABENDESSEN'] as const).map((type) => ({
    id: `${type}-${date.getDate()}`,
    type,
    date,
  }))
)

const text = ref('')
const zahl = ref<number>()
const betrag = ref<number | null>(6500)
const datum = ref<Date>()
const ort = ref<string>()
const gewaehlt = ref('')
const schalter = ref(true)
const haken = ref(true)
const liste = ref(['Vegetarisch'])
const radio = ref('ja')
const adresse = ref<IAddress>({ street: '', streetNumber: '', zip: '', city: '' })
const treffer = ref<string>()
const zeile = ref({ anzahl: 4, betrag: 1250 })
const uhrzeit = ref('')
const code = ref('')
const naechte = ref<Date[]>([tage[0]!])
const mahlzeitenIds = ref<string[]>([])
const beschreibung = ref('<p>Vier Tage am See mit <strong>Spielen</strong> und Lagerfeuer.</p>')

async function hochladen({ name }: File) {
  toast.info(`„${name}“ wird hier nicht gespeichert.`)
}

const motiv = ref<keyof typeof zeichnungNamen>('ZELTLAGER')
</script>

<template>
  <ComponentPreview
    name="BasicInput, BasicInputNumber, BasicTextArea"
    description="Felder sind so breit wie ihr Inhalt. Kurze Felder stehen in felder-zeile."
    props='breite="datum | zeitraum | zahl | betrag | auswahl | kurz | lang | voll", hinweis, required, disabled'
  >
    <div class="felder-zeile w-full">
      <BasicInput
        v-model="text"
        label="Name"
        placeholder="z.B. Haus am See"
        required
      />
      <BasicInputNumber
        v-model="zahl"
        label="Plätze"
        :min="1"
      />
    </div>
    <BasicInput
      model-value="Waldheim am Brahmsee"
      label="Gesperrt"
      disabled
    />
    <BasicTextArea
      v-model="text"
      class="w-full"
      label="Bemerkung"
      hinweis="Steht nicht im Ticket"
      :rows="3"
    />
  </ComponentPreview>
  <ComponentPreview
    name="BasicSelect, BasicDatepicker, BasicTypeahead"
    description="Auswahl aus einer Liste, Datum und Suche. Die Listen liegen auch im Fenster über allem anderen."
    props="BasicSelect: options, multiple · BasicDatepicker: range, enableTimePicker · BasicTypeahead: query, strict, sync"
  >
    <div class="felder-zeile w-full">
      <BasicSelect
        v-model="ort"
        label="Unterkunft"
        :options="orte.map((name) => ({ value: name, label: name }))"
      />
      <BasicDatepicker
        v-model="datum"
        label="Beginn"
      />
    </div>
    <BasicTypeahead
      v-model="treffer"
      class="w-full"
      label="Ort suchen"
      placeholder="z.B. Zelt"
      sync
      :query="(suche: string) => orte.filter((name) => name.toLowerCase().includes(suche.toLowerCase()))"
    />
  </ComponentPreview>
  <ComponentPreview
    name="BasicSwitch, BasicCheckbox"
    description="Der Schalter gilt sofort oder für eine ganze Seite, der Haken bestätigt etwas."
    props="BasicSwitch: label, hinweis, in Tabellen aria-label statt label"
  >
    <BasicSwitch
      v-model="schalter"
      label="Eigenes Titelbild erlauben"
      hinweis="Gilt für alle Gliederungen"
    />
    <BasicSwitch
      v-model="schalter"
      aria-label="Schalter in einer Tabelle"
    />
    <BasicSwitch
      :model-value="false"
      label="Gesperrt"
      disabled
    />
    <BasicCheckbox
      v-model="haken"
      label="Ich habe die Codes gesichert"
    />
  </ComponentPreview>
  <ComponentPreview
    name="BasicRadio, BasicCheckboxListe"
    description="Kurze Auswahl ohne Erklärung, eine oder mehrere Möglichkeiten."
    props="options"
  >
    <BasicRadio
      v-model="radio"
      label="Kann schwimmen"
      :options="[
        { label: 'Ja', value: 'ja' },
        { label: 'Nein', value: 'nein' },
      ]"
    />
    <BasicCheckboxListe
      v-model="liste"
      label="Ernährung"
      :options="['Vegetarisch', 'Vegan', 'Ohne Gluten']"
    />
  </ComponentPreview>
  <ComponentPreview
    name="GeldFeld, BasicInputPhoneNumber, BasicPassword"
    description="Beträge sind ganze Cent, die Telefonnummer hat eine Ländervorwahl."
  >
    <div class="felder-zeile w-full">
      <GeldFeld
        v-model="betrag"
        label="Beitrag"
      />
    </div>
    <BasicInputPhoneNumber
      v-model="text"
      label="Telefon"
    />
    <BasicPassword
      model-value=""
      label="Passwort"
      disable-validation
    />
  </ComponentPreview>
  <ComponentPreview
    name="ZahlFeld, BetragFeld, Auswahl"
    description="Kleine Felder für Tabellen, die Überschrift steht über der Spalte."
    props="label für Screenreader, sofort, abweichend, nullZeigen"
  >
    <div class="flex flex-wrap items-center gap-3.5">
      <ZahlFeld
        v-model="zeile.anzahl"
        label="Anzahl"
      />
      <BetragFeld
        v-model="zeile.betrag"
        label="Betrag"
        breite="!w-24"
      />
      <BetragFeld
        v-model="zeile.betrag"
        label="Abweichender Betrag"
        breite="!w-24"
        abweichend
      />
      <Auswahl
        :wert="gewaehlt"
        label="Unterkunft"
        platzhalter="auswählen"
        :optionen="orte.map((name) => ({ wert: name, text: name }))"
        @waehlen="(wert) => (gewaehlt = wert)"
      />
    </div>
  </ComponentPreview>
  <ComponentPreview
    name="Zeitfeld, Ziffernfeld"
    description="Uhrzeit und Code mit sechs Ziffern."
    props="Ziffernfeld: fokus, disabled"
  >
    <label for="muster-uhrzeit">Uhrzeit</label>
    <Zeitfeld
      id="muster-uhrzeit"
      v-model="uhrzeit"
      platzhalter="18:00"
    />
    <Ziffernfeld v-model="code" />
  </ComponentPreview>
  <ComponentPreview
    name="NaechteWahl, MahlzeitenWahl"
    description="Nächte und Mahlzeiten eines Zeitraums."
    props="NaechteWahl: gross, disabled"
  >
    <NaechteWahl
      v-model="naechte"
      class="w-full"
      label="Übernachtungen"
      :naechte="tage"
    />
    <MahlzeitenWahl
      v-model="mahlzeitenIds"
      class="w-full"
      :mahlzeiten="mahlzeiten"
      :von="tage[0]!"
      :bis="tage[2]!"
    />
  </ComponentPreview>
  <ComponentPreview
    name="AddressFields"
    description="Suche nach einer Adresse, ein Treffer füllt die Felder darunter."
    props="kompakt, optional"
  >
    <div class="w-full">
      <AddressFields v-model="adresse" />
    </div>
  </ComponentPreview>
  <ComponentPreview
    name="InputFileUploadArea, BasicDropdown"
    description="Datei wählen oder hineinziehen, dazu das Menü mit eigenem Inhalt."
    props="accept, multiple, uploadText, onUpload"
  >
    <InputFileUploadArea
      class="w-full"
      :multiple="false"
      upload-text="Datei hierher ziehen oder klicken"
      :on-upload="hochladen"
    />
    <BasicDropdown button-style="rounded-lg border border-gray-300 px-4 py-2 dark:border-gray-600">
      <template #buttonContent>Menü öffnen</template>
      <template #dropdownContent><p class="mb-0 px-3 py-2">Eigener Inhalt</p></template>
    </BasicDropdown>
  </ComponentPreview>
  <ComponentPreview
    name="BasicEditor"
    description="Text mit Überschriften, Listen und Links."
    props="compact, ausfuehrlich"
    breit
  >
    <BasicEditor
      v-model="beschreibung"
      class="w-full"
      label="Beschreibung"
      ausfuehrlich
    />
    <BasicEditor
      v-model="beschreibung"
      class="w-full"
      label="Kurzer Text"
      compact
    />
  </ComponentPreview>
  <ComponentPreview
    name="BildAuswahl"
    description="Eine von mehreren Kacheln mit Bild. Mit `punkt` statt `bild` steht ein Farbpunkt vor dem Namen."
    props="spalten: 2 | 3 | viele, #bild"
    breit
  >
    <BildAuswahl
      v-model="motiv"
      class="w-full"
      label="Zeichnung"
      :spalten="3"
      :optionen="werte(zeichnungNamen).map((wert) => ({ wert, text: zeichnungNamen[wert], bild: kachel({ farbwelt: 'WALD', zeichnung: wert }) }))"
    />
  </ComponentPreview>
</template>
