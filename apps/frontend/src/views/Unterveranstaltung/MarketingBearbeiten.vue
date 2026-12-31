<script setup lang="ts">
import { ComputerDesktopIcon, DevicePhoneMobileIcon, DocumentDuplicateIcon, EyeIcon, PlusIcon } from '@heroicons/vue/24/outline'
import { useNow } from '@vueuse/core'
import { computed, ref, useTemplateRef, watch } from 'vue'
import { useRoute } from 'vue-router'
import { toast } from 'vue-sonner'

import BasicInput from '@/components/BasicInputs/BasicInput.vue'
import BasicSwitch from '@/components/BasicInputs/BasicSwitch.vue'
import MarketingVorschau from '@/components/oeffentlich/MarketingVorschau.vue'
import Badge from '@/components/UIComponents/Badge.vue'
import Button from '@/components/UIComponents/Button.vue'
import Card from '@/components/UIComponents/Card.vue'
import ConfirmDialog from '@/components/UIComponents/ConfirmDialog.vue'
import Loading from '@/components/UIComponents/Loading.vue'
import PageHeader from '@/components/UIComponents/PageHeader.vue'
import RouteTabs from '@/components/UIComponents/RouteTabs.vue'
import SaveBar from '@/components/UIComponents/SaveBar.vue'
import Umschalter from '@/components/UIComponents/Umschalter.vue'
import { useBildschirm } from '@/composables/useBildschirm'
import { useFormDraft } from '@/composables/useFormDraft'
import { useFragen } from '@/composables/useFragen'
import { useMarketing } from '@/composables/useMarketing'
import { useRouteTitle } from '@/composables/useRouteTitle'
import { dayjs } from '@codeanker/helpers'
import { ValidateForm } from '@codeanker/validation'
import { abschnitte, type AbschnittId } from './marketing/abschnitte'
import Beschreibung from './marketing/Beschreibung.vue'
import { toEntwurf, toPatch, toVorschau } from './marketing/entwurf'
import FrageFormular, { type Frage } from './marketing/FrageFormular.vue'
import FragenGruppe from './marketing/FragenGruppe.vue'
import Gestaltung from './marketing/Gestaltung.vue'
import Gruende from './marketing/Gruende.vue'
import Kontakt from './marketing/Kontakt.vue'
import Kopfbereich from './marketing/Kopfbereich.vue'

const { setTitle } = useRouteTitle()
setTitle('Marketingseite')

const route = useRoute()
const abschnitt = computed(() => route.params.abschnitt as AbschnittId)
const { id, seite, ausschreibung, link, speichern, isPending } = useMarketing()
const { form: entwurf, dirty, reset } = useFormDraft(seite, toEntwurf)

const tabs = abschnitte.map(({ id: ziel, name }) => ({
  name,
  to: { name: 'Marketingseite bearbeiten', params: { abschnitt: ziel } },
}))

// Frisch hochgeladene Bilder zeigt der Browser aus dem Speicher
const neueBilder = ref<Record<string, string>>({})
const urls = computed(() => ({
  ...Object.fromEntries((seite.value?.heroImages ?? []).map(({ fileId, url }) => [fileId, url])),
  ...neueBilder.value,
}))
const vorschau = computed(() =>
  seite.value && entwurf.value ? toVorschau(seite.value, entwurf.value, urls.value) : undefined
)

const { istSmartphone } = useBildschirm()
const ansicht = ref<'desktop' | 'smartphone'>(istSmartphone.value ? 'smartphone' : 'desktop')

const jetzt = useNow({ interval: 1000 })
const geaendertUm = ref('')
watch(entwurf, () => (geaendertUm.value = dayjs(jetzt.value).format('HH:mm')), { deep: true })

const formular = useTemplateRef<InstanceType<typeof ValidateForm>>('formular')

async function veroeffentlichen() {
  const pruefung = await formular.value?.validate()
  if (!pruefung?.valid) return
  speichern({
    data: { ...toPatch(entwurf.value!), veroeffentlicht: true },
    meldung: seite.value?.veroeffentlicht ? 'Die Änderungen stehen auf der Seite' : 'Die Seite ist veröffentlicht',
  })
}
function entwurfSpeichern() {
  speichern({ data: toPatch(entwurf.value!), meldung: 'Änderungen gespeichert' })
}

async function linkKopieren() {
  await navigator.clipboard.writeText(link.value)
  toast.success('Link in Zwischenablage kopiert')
}

const fragen = useFragen(id)
const gruppen = computed(() => Object.entries(seite.value?.faqs ?? {}))
const offen = ref<{ key: string; frage?: Frage }>()
const zuLoeschen = ref<Frage>()

const oeffnen = (frage?: Frage) => (offen.value = { key: frage?.id ?? crypto.randomUUID(), frage })

/** Die Reihenfolge gilt für die ganze Seite, gezogen wird nur innerhalb einer Kategorie */
function sortieren(kategorie: string, ids: string[]) {
  fragen.order.mutate(gruppen.value.flatMap(([name, liste]) => (name === kategorie ? ids : liste.map((f) => f.id))))
}
</script>

<template>
  <Loading
    v-if="!seite || !entwurf || !vorschau"
    color="primary"
  />
  <template v-else>
    <PageHeader
      title="Marketingseite"
      :description="`Seite der ${seite.gliederung.name}${ausschreibung ? `, ${ausschreibung.veranstaltung.name}` : ''}`"
    >
      <template #badge>
        <Badge
          :color="seite.veroeffentlicht ? 'secondary' : 'muted'"
          :text="seite.veroeffentlicht ? 'Veröffentlicht' : 'Entwurf'"
        />
      </template>
      <template v-if="abschnitt === 'fragen'">
        <Button
          v-if="link"
          color="secondary"
          class="flex items-center"
          :href="link"
        >
          <EyeIcon class="size-5" />
          <span>Seite ansehen</span>
        </Button>
        <Button
          class="flex items-center"
          @click="oeffnen()"
        >
          <PlusIcon class="size-5" />
          <span>Neue Frage</span>
        </Button>
      </template>
      <template v-else>
        <Button
          v-if="link"
          color="secondary"
          class="flex items-center"
          @click="linkKopieren"
        >
          <DocumentDuplicateIcon class="size-5" />
          <span>Link kopieren</span>
        </Button>
        <Button
          :disabled="isPending || (seite.veroeffentlicht && !dirty)"
          @click="veroeffentlichen"
        >
          {{ seite.veroeffentlicht ? 'Änderungen veröffentlichen' : 'Seite veröffentlichen' }}
        </Button>
      </template>
    </PageHeader>
    <RouteTabs :tabs="tabs" />

    <div
      v-if="abschnitt === 'fragen'"
      class="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,11fr)_minmax(0,9fr)]"
    >
      <div class="flex min-w-0 flex-col gap-6">
        <FragenGruppe
          v-for="[name, liste] in gruppen"
          :key="name"
          :name="name"
          :fragen="liste"
          :aktiv-id="offen?.frage?.id"
          @open="oeffnen"
          @remove="(frage) => (zuLoeschen = frage)"
          @order="(ids) => sortieren(name, ids)"
        />
        <p
          v-if="gruppen.length === 0"
          class="mb-0 text-gray-600 dark:text-gray-400"
        >
          Noch keine Fragen. Häufig gefragt wird nach Gepäck, Anreise und Abmeldung.
        </p>
      </div>
      <div
        class="flex min-w-0 flex-col gap-5"
        :class="{ 'max-xl:order-first': offen }"
      >
        <FrageFormular
          v-if="offen"
          :key="offen.key"
          :frage="offen.frage"
          :kategorien="gruppen.map(([name]) => name)"
          :saving="fragen.save.isPending.value"
          @save="(faq) => fragen.save.mutate({ id: offen?.frage?.id, faq }, { onSuccess: () => (offen = undefined) })"
          @remove="zuLoeschen = offen.frage"
          @close="offen = undefined"
        />
        <ValidateForm @submit="entwurfSpeichern">
          <Card title="Nachfragen">
            <div class="flex flex-col gap-4">
              <BasicInput
                v-model="entwurf.faqEmail"
                type="email"
                label="E-Mail für Nachfragen"
                hinweis="Steht unter den Fragen auf der Marketingseite"
              />
              <BasicSwitch
                v-model="entwurf.faqVisible"
                label="Fragen auf der Seite anzeigen"
              />
            </div>
          </Card>
          <SaveBar
            :dirty="dirty"
            :saving="isPending"
            @discard="reset"
          />
        </ValidateForm>
      </div>
    </div>
    <ValidateForm
      v-else
      ref="formular"
      @submit="entwurfSpeichern"
    >
      <Gruende
        v-if="abschnitt === 'gruende'"
        v-model="entwurf"
        :seite="seite"
      />
      <div
        v-else
        class="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,14fr)_minmax(0,13fr)]"
      >
        <div class="flex min-w-0 flex-col gap-5">
          <Gestaltung
            v-if="abschnitt === 'gestaltung'"
            v-model="entwurf"
            :seite="seite"
          />
          <Kopfbereich
            v-if="abschnitt === 'kopfbereich'"
            v-model="entwurf"
            :urls="urls"
            @bild="(fileId, url) => (neueBilder[fileId] = url)"
          />
          <Beschreibung
            v-if="abschnitt === 'kopfbereich' || abschnitt === 'beschreibung'"
            v-model="entwurf"
          />
          <Kontakt
            v-if="abschnitt === 'kontakt'"
            v-model="entwurf"
          />
        </div>
        <section
          class="min-w-0 rounded-xl border border-gray-200 bg-gray-50 p-[18px] xl:sticky xl:top-5 dark:border-gray-700 dark:bg-gray-900"
          aria-labelledby="vorschau-titel"
        >
          <div class="mb-3.5 flex flex-wrap items-center justify-between gap-3">
            <h2
              id="vorschau-titel"
              class="mb-0 text-lg font-semibold"
            >
              Vorschau
            </h2>
            <span class="grow text-gray-600 dark:text-gray-400">{{
              dirty ? `Entwurf, ${geaendertUm} Uhr` : 'Gespeicherter Stand'
            }}</span>
            <Umschalter
              v-model="ansicht"
              label="Ansicht der Vorschau"
              :optionen="[
                { wert: 'desktop', text: 'Desktop', symbol: ComputerDesktopIcon },
                { wert: 'smartphone', text: 'Smartphone', symbol: DevicePhoneMobileIcon },
              ]"
            />
          </div>
          <!-- Bleibt beim Auswählen im Blick und scrollt für sich, auch mit der Tastatur -->
          <div
            class="max-h-[min(662px,calc(100svh-200px))] overflow-y-auto rounded-xl"
            role="region"
            aria-label="Seite in der Vorschau"
            tabindex="0"
          >
            <MarketingVorschau
              :seite="vorschau"
              :ansicht="ansicht"
            />
          </div>
        </section>
      </div>
      <SaveBar
        v-if="!seite.veroeffentlicht"
        :dirty="dirty"
        :saving="isPending"
        @discard="reset"
      />
    </ValidateForm>
  </template>

  <ConfirmDialog
    :open="zuLoeschen !== undefined"
    title="Frage löschen?"
    :description="`„${zuLoeschen?.question}“ verschwindet auch von der Marketingseite.`"
    action="Löschen"
    @update:open="(value) => !value && (zuLoeschen = undefined)"
    @confirm="
      zuLoeschen &&
        fragen.remove.mutate(zuLoeschen.id, {
          onSuccess: () => (offen = undefined),
        })
    "
  />
</template>
