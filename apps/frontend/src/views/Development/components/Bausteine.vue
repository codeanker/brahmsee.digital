<script setup lang="ts">
import { AdjustmentsHorizontalIcon, HomeIcon, TruckIcon, UserIcon } from '@heroicons/vue/24/outline'
import { useQuery } from '@tanstack/vue-query'
import { ref } from 'vue'

import { apiClient } from '@/api'
import BasicInput from '@/components/BasicInputs/BasicInput.vue'
import ActionMenu from '@/components/UIComponents/ActionMenu.vue'
import Badge from '@/components/UIComponents/Badge.vue'
import BelegungsBalken from '@/components/UIComponents/BelegungsBalken.vue'
import Breadcrumbs from '@/components/UIComponents/Breadcrumbs.vue'
import Button from '@/components/UIComponents/Button.vue'
import Card from '@/components/UIComponents/Card.vue'
import ChipKnopf from '@/components/UIComponents/ChipKnopf.vue'
import CircularProgress from '@/components/UIComponents/CircularProgress.vue'
import CopyField from '@/components/UIComponents/CopyField.vue'
import DatenListe from '@/components/UIComponents/DatenListe.vue'
import DruckSeite from '@/components/UIComponents/DruckSeite.vue'
import ExportKnopf from '@/components/UIComponents/ExportKnopf.vue'
import GliederungLogo from '@/components/UIComponents/GliederungLogo.vue'
import Hinweis from '@/components/UIComponents/Hinweis.vue'
import KartenTabelle from '@/components/UIComponents/KartenTabelle.vue'
import Kennzahlen from '@/components/UIComponents/Kennzahlen.vue'
import KontaktItem from '@/components/UIComponents/KontaktItem.vue'
import Loading from '@/components/UIComponents/Loading.vue'
import MengenTabelle from '@/components/UIComponents/MengenTabelle.vue'
import NichtGefunden from '@/components/UIComponents/NichtGefunden.vue'
import NurAnsehen from '@/components/UIComponents/NurAnsehen.vue'
import PageHeader from '@/components/UIComponents/PageHeader.vue'
import PersonFoto from '@/components/UIComponents/PersonFoto.vue'
import RadioKarten from '@/components/UIComponents/RadioKarten.vue'
import RouteTabs from '@/components/UIComponents/RouteTabs.vue'
import SanitizedHtml from '@/components/UIComponents/SanitizedHtml.vue'
import SaveBar from '@/components/UIComponents/SaveBar.vue'
import SchrittFuss from '@/components/UIComponents/SchrittFuss.vue'
import SchrittKopf from '@/components/UIComponents/SchrittKopf.vue'
import Umschalter from '@/components/UIComponents/Umschalter.vue'
import UserLogo from '@/components/UIComponents/UserLogo.vue'
import VeranstaltungCard from '@/components/UIComponents/VeranstaltungCard.vue'
import VerdeckteAngaben from '@/components/UIComponents/VerdeckteAngaben.vue'
import ComponentPreview from './ComponentPreview.vue'
import DataTableComponent from './DataTableComponent.vue'

const { data: veranstaltungen } = useQuery({
  queryKey: ['veranstaltung', 'list'],
  queryFn: () => apiClient.veranstaltung.list.query(),
})

const satz = ref('staffel')
const ansicht = ref('unterkunft')
const chips = ref(['Vegetarisch'])
const druckt = ref(false)
const kontakt = ref({ firstname: 'Swantje', lastname: 'Muster', telefon: '', istErziehungsberechtigt: true })

const umschalten = (chip: string) =>
  (chips.value = chips.value.includes(chip) ? chips.value.filter((c) => c !== chip) : [...chips.value, chip])
function drucken() {
  druckt.value = true
  addEventListener('afterprint', () => (druckt.value = false), { once: true })
  // Erst drucken, wenn die Seite dafür im Dokument steht
  requestAnimationFrame(() => print())
}
</script>

<template>
  <ComponentPreview
    name="Button"
    description="Ein Hauptknopf je Seite oder Fenster."
    props='color="primary | secondary | outline | danger | danger-outline | warning | info", klein, gross, rund, full, disabled, to, href'
  >
    <div class="flex flex-wrap items-center gap-2">
      <Button>Speichern</Button>
      <Button color="secondary">Exportieren</Button>
      <Button color="outline">Abbrechen</Button>
      <Button color="danger">Löschen</Button>
      <Button color="danger-outline">Löschen</Button>
      <Button color="warning">Warnung</Button>
      <Button color="info">Info</Button>
      <Button disabled>Gesperrt</Button>
      <Button
        color="outline"
        klein
        >Klein</Button
      >
    </div>
    <div class="flex flex-wrap items-center gap-2">
      <Button gross>Groß, für Seiten mit nur einem Formular</Button>
      <Button rund>Rund, für öffentliche Seiten</Button>
    </div>
  </ComponentPreview>
  <ComponentPreview
    name="Badge"
    description="Stand oder Anzahl, höchstens zwei Wörter."
    props='color="secondary | warning | danger | muted | primary"'
  >
    <div class="flex flex-wrap gap-2">
      <Badge
        color="secondary"
        text="Bestätigt"
      />
      <Badge
        color="warning"
        text="Offen"
      />
      <Badge
        color="danger"
        text="Abgelehnt"
      />
      <Badge text="Entwurf" />
      <Badge
        color="primary"
        text="Neu"
      />
    </div>
  </ComponentPreview>
  <ComponentPreview
    name="RadioKarten"
    description="Eine von wenigen Möglichkeiten, die eine Erklärung brauchen."
    props="options mit label, description, wert, hinweis und symbol, ohneUeberschrift"
  >
    <RadioKarten
      v-model="satz"
      class="w-full"
      label="Satz"
      :options="[
        {
          value: 'staffel',
          label: 'Staffel',
          description: 'Laut Reisekostenordnung',
          symbol: AdjustmentsHorizontalIcon,
        },
        {
          value: 'material',
          label: 'Material transportiert',
          description: 'Für alle Kilometer',
          wert: '0,30 € je km',
          symbol: TruckIcon,
        },
      ]"
    />
  </ComponentPreview>
  <ComponentPreview
    name="Umschalter, ChipKnopf"
    description="Umschalter für zwei bis vier Ansichten derselben Daten, von den Chips lassen sich mehrere wählen."
  >
    <Umschalter
      v-model="ansicht"
      label="Ansicht"
      :optionen="[
        { wert: 'unterkunft', text: 'Nach Unterkunft' },
        { wert: 'gliederung', text: 'Nach Gliederung' },
      ]"
    />
    <div class="flex flex-wrap gap-2">
      <ChipKnopf
        v-for="chip in ['Vegetarisch', 'Vegan', 'Ohne Gluten']"
        :key="chip"
        :aktiv="chips.includes(chip)"
        @click="umschalten(chip)"
        >{{ chip }}</ChipKnopf
      >
    </div>
  </ComponentPreview>
  <ComponentPreview
    name="Hinweis"
    description="Kasten für etwas, das auffallen soll."
    props='art="gut | warnung | info"'
  >
    <Hinweis
      class="w-full"
      art="gut"
    >
      <b class="block font-semibold">Alle 27 Personen haben einen Platz</b>
      In Zelt 3 bleiben 2 Plätze frei.
    </Hinweis>
    <Hinweis
      class="w-full"
      art="warnung"
      >1 Person ist freigegeben, hat aber noch kein Formular.</Hinweis
    >
    <Hinweis
      class="w-full"
      art="info"
      >Die Seite ist erst nach dem Veröffentlichen sichtbar.</Hinweis
    >
  </ComponentPreview>
  <ComponentPreview
    name="Card, DatenListe"
    description="Karte mit Bezeichnungen und Werten."
    props="Card: title, description, editLabel, Slot aside"
  >
    <Card
      class="w-full"
      title="Anmeldung"
      description="DLRG Eckernförde"
      edit-label="Anmeldung bearbeiten"
    >
      <DatenListe
        :daten="[
          { name: 'Eingegangen', wert: '12.01.2027' },
          { name: 'T-Shirt', wert: '146/152' },
          { name: 'Beitrag', wert: '98,00 €' },
        ]"
      />
    </Card>
  </ComponentPreview>
  <ComponentPreview
    name="KartenTabelle"
    description="Kurze Tabelle in einer Karte."
    props="spalten mit name, breite und versteckt"
  >
    <KartenTabelle
      class="w-full"
      :spalten="[{ name: 'Unterkunft' }, { name: 'Belegt' }, { name: 'Status' }]"
    >
      <tr>
        <td>Haus am See</td>
        <td>30 von 30</td>
        <td>
          <Badge
            color="secondary"
            text="voll"
          />
        </td>
      </tr>
      <tr>
        <td>Zeltplatz 1</td>
        <td>41 von 80</td>
        <td><Badge text="frei" /></td>
      </tr>
    </KartenTabelle>
  </ComponentPreview>
  <ComponentPreview
    name="MengenTabelle"
    description="Breite Tabelle mit Zahlen, auf dem Smartphone bleibt die erste Spalte stehen."
    props="Klassen gruppe, summe, hinterlegt, nur-breit, nur-schmal"
  >
    <MengenTabelle
      label="T-Shirts"
      class="w-full"
    >
      <thead>
        <tr>
          <th scope="col">Größe</th>
          <th scope="col">Bestellt</th>
          <th scope="col">Noch da</th>
        </tr>
      </thead>
      <tbody>
        <tr class="gruppe">
          <th
            scope="rowgroup"
            colspan="3"
          >
            Kinder
          </th>
        </tr>
        <tr>
          <th scope="row">122/128</th>
          <td>12</td>
          <td>4</td>
        </tr>
        <tr class="hinterlegt">
          <th scope="row">134/140</th>
          <td>16</td>
          <td>7</td>
        </tr>
      </tbody>
      <tfoot>
        <tr class="summe">
          <th scope="row">Zusammen</th>
          <td>28</td>
          <td>11</td>
        </tr>
      </tfoot>
    </MengenTabelle>
  </ComponentPreview>
  <ComponentPreview
    name="DataTable"
    description="Listen aus der Datenbank, mit Filter, MoreFilters, SavedFilters, ColumnChooser und TablePopover. Auf dem Smartphone zeigt MobileListe die Zeilen."
    props="query, columns, groupBy, selectId, isActive, v-model:filters"
    breit
  >
    <div class="w-full">
      <DataTableComponent />
    </div>
  </ComponentPreview>
  <ComponentPreview
    name="PageHeader, Breadcrumbs"
    description="Jede Seite beginnt mit PageHeader. Breadcrumbs stehen im Rahmen der Anwendung."
    props="title, description, Slot badge"
    breit
  >
    <Breadcrumbs />
    <PageHeader
      class="w-full"
      title="Unterbringung"
      description="468 Personen auf Häuser, Zimmer und Zelte verteilen"
    >
      <template #badge><Badge text="Entwurf" /></template>
      <Button color="secondary">Drucken</Button>
      <ExportKnopf href="#">Als Excel</ExportKnopf>
    </PageHeader>
  </ComponentPreview>
  <ComponentPreview
    name="SaveBar"
    description="Nur auf Seiten, im Fenster stehen die Knöpfe unten."
    props="dirty, saving"
  >
    <SaveBar
      class="w-full"
      dirty
    />
  </ComponentPreview>
  <ComponentPreview
    name="RouteTabs"
    description="Reiter mit eigener Adresse."
    props="tabs mit name, icon, to und count"
  >
    <RouteTabs
      class="w-full"
      :tabs="[
        { name: 'Komponenten', icon: HomeIcon, to: { name: 'Komponenten' }, count: 4 },
        { name: 'Mitwirkende', icon: UserIcon, to: { name: 'Mitwirkende' } },
      ]"
    />
  </ComponentPreview>
  <ComponentPreview
    name="Kennzahlen"
    description="Zahlen über einer Tabelle."
    props='zahlen mit text, wert und farbe="gut | schlecht | offen"'
  >
    <Kennzahlen
      :zahlen="[
        { text: 'Schlafplätze', wert: 203 },
        { text: 'verteilt', wert: 74, farbe: 'gut' },
        { text: 'noch zu verteilen', wert: 18, farbe: 'schlecht' },
        { text: 'reserviert', wert: 8, farbe: 'offen' },
      ]"
    />
  </ComponentPreview>
  <ComponentPreview
    name="CircularProgress, BelegungsBalken, Loading"
    description="Belegung als Kreis oder Balken, Loading solange Daten fehlen."
    props='CircularProgress: progress, size, strokeWidth · BelegungsBalken: ohneText, zuViel · Loading: size="sm | md | lg"'
  >
    <div class="flex flex-wrap items-center gap-5">
      <CircularProgress
        :progress="66"
        :size="88"
        :stroke-width="9"
      />
      <Loading />
      <Loading size="md" />
      <Loading size="lg" />
    </div>
    <BelegungsBalken
      class="w-full"
      :belegt="33"
      :plaetze="50"
    />
    <BelegungsBalken
      class="w-full"
      :belegt="52"
      :plaetze="50"
      zu-viel
    />
  </ComponentPreview>
  <ComponentPreview
    v-if="veranstaltungen?.[0]"
    name="VeranstaltungCard"
    description="Veranstaltung auf der Startseite."
  >
    <VeranstaltungCard
      class="w-full"
      :veranstaltung="veranstaltungen[0]"
    />
  </ComponentPreview>
  <ComponentPreview
    name="UserLogo, PersonFoto, GliederungLogo"
    description="Foto oder Anfangsbuchstaben einer Person, Foto in einer Anmeldung und Logo der Gliederung."
    props='UserLogo: size="sm | xl", edit · GliederungLogo: frei'
  >
    <div class="flex flex-wrap items-center gap-5">
      <UserLogo
        name="Swantje Muster"
        css-classes="size-9 shrink-0"
      />
      <PersonFoto
        person-id=""
        name="Swantje Muster"
      />
      <GliederungLogo name="Eckernförde" />
      <GliederungLogo
        name="Eckernförde"
        frei
        class="text-[21px]"
      />
    </div>
  </ComponentPreview>
  <ComponentPreview
    name="ActionMenu, CopyField"
    description="Weitere Aktionen zu einem Eintrag, Link zum Kopieren."
    props="ActionMenu: items mit name, href, onSelect und danger"
  >
    <ActionMenu
      :items="[
        { name: 'Bearbeiten', onSelect: () => {} },
        { name: 'Löschen', danger: true, onSelect: () => {} },
      ]"
    >
      <Button color="outline">Weitere Aktionen</Button>
    </ActionMenu>
    <CopyField
      class="w-full"
      label="Anmeldelink"
      url="https://example.org/ausschreibung"
    />
  </ComponentPreview>
  <ComponentPreview
    name="NurAnsehen, VerdeckteAngaben"
    description="Wenn die Rolle nur zum Ansehen reicht oder etwas gar nicht zeigt."
    props="NurAnsehen: gesperrt"
  >
    <div class="w-full">
      <NurAnsehen gesperrt>
        <BasicInput
          model-value="Haus am See"
          label="Unterkunft"
        />
      </NurAnsehen>
    </div>
    <VerdeckteAngaben />
  </ComponentPreview>
  <ComponentPreview
    name="KontaktItem"
    description="Notfallkontakt im Formular einer Person."
    props="showRemoveOption"
  >
    <KontaktItem
      v-model="kontakt"
      class="w-full"
      show-remove-option
    />
  </ComponentPreview>
  <ComponentPreview
    name="SanitizedHtml, NichtGefunden"
    description="Gespeicherter Text aus dem Editor und die Seite für unbekannte Adressen."
  >
    <SanitizedHtml
      class="prose dark:prose-invert"
      html="<p>Bringt bitte <strong>Badesachen</strong> und eine Isomatte mit.</p>"
    />
    <NichtGefunden />
  </ComponentPreview>
  <ComponentPreview
    name="SchrittKopf, SchrittFuss, DruckSeite"
    description="Kopf und Fuß für Formulare in Schritten gibt es nur auf dem Smartphone, DruckSeite nur auf Papier."
    props="SchrittKopf: titel, text, zurueck · DruckSeite: titel, untertitel, quer"
  >
    <SchrittKopf
      titel="Anmeldung"
      text="Schritt 2 von 4"
      zurueck="Zurück"
    />
    <Button
      color="outline"
      @click="drucken"
      >DruckSeite drucken</Button
    >
    <DruckSeite
      v-if="druckt"
      titel="Belegungsplan"
      untertitel="Kopf und Fuß stehen auf jedem Ausdruck"
    >
      <p>Hier steht der Inhalt.</p>
    </DruckSeite>
    <SchrittFuss class="w-full">
      <Button full>Weiter</Button>
    </SchrittFuss>
  </ComponentPreview>
</template>
