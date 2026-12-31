<script setup lang="ts">
import { ValidateForm } from '@codeanker/validation'
import { ArrowUpTrayIcon, PlusIcon, XMarkIcon } from '@heroicons/vue/24/outline'
import { useQuery } from '@tanstack/vue-query'
import { computed, ref } from 'vue'
import { toast } from 'vue-sonner'

import { apiClient } from '@/api'
import BasicDatepicker from '@/components/BasicInputs/BasicDatepicker.vue'
import BasicInput from '@/components/BasicInputs/BasicInput.vue'
import BasicSwitch from '@/components/BasicInputs/BasicSwitch.vue'
import BasicTextArea from '@/components/BasicInputs/BasicTextArea.vue'
import GeldFeld from '@/components/BasicInputs/GeldFeld.vue'
import Button from '@/components/UIComponents/Button.vue'
import Card from '@/components/UIComponents/Card.vue'
import Loading from '@/components/UIComponents/Loading.vue'
import SaveBar from '@/components/UIComponents/SaveBar.vue'
import { useAktiveVeranstaltung } from '@/composables/useAktiveVeranstaltung'
import { useAssets } from '@/composables/useAssets'
import { useFormDraft } from '@/composables/useFormDraft'
import { useSpeichern } from '@/composables/useSpeichern'
import { handleUpload } from '@/helpers/handleUpload'
import TshirtGroesseDialog from './TshirtGroesseDialog.vue'

const { veranstaltungId, darfHier } = useAktiveVeranstaltung()
const { logo } = useAssets()

const { data, refetch } = useQuery({
  queryKey: ['tshirt', 'einstellungen', veranstaltungId],
  queryFn: () => apiClient.tshirt.einstellungen.query({ veranstaltungId: veranstaltungId.value! }),
  enabled: computed(() => !!veranstaltungId.value),
  meta: { seite: true },
})
const { form, dirty, reset } = useFormDraft(data, ({ motivUrl: _, groessen, ...angebot }) => ({
  ...angebot,
  groessen: groessen.map((groesse) => ({ ...groesse })),
}))

const { mutate: speichern, isPending } = useSpeichern(
  () => {
    const { groessen, preisVorbestellt, preisVorOrt, ...angebot } = form.value!
    return apiClient.tshirt.einstellungenPatch.mutate({
      veranstaltungId: veranstaltungId.value!,
      data: {
        ...angebot,
        preisVorbestellt: preisVorbestellt ?? 0,
        preisVorOrt: preisVorOrt ?? 0,
        groessen: groessen.map(({ id, name, kinder, aktiv }) => ({ id, name, kinder, aktiv })),
      },
    })
  },
  {
    laedt: [['tshirt', 'get'], ['veranstaltung'], ['ausschreibung'], ['unterveranstaltung']],
    erfolg: 'T-Shirts gespeichert',
    fehler: 'Die T-Shirts konnten nicht gespeichert werden.',
    danach: () => void neuLaden(),
  }
)
/** Neue Größen haben erst nach dem Speichern eine Kennung */
async function neuLaden() {
  await refetch()
  reset()
}

const fuegtHinzu = ref(false)
function hinzufuegen(groesse: { name: string; kinder: boolean }) {
  const liste = form.value!.groessen
  // Kindergrößen stehen vor den übrigen
  const stelle = groesse.kinder ? liste.filter(({ kinder }) => kinder).length : liste.length
  liste.splice(stelle, 0, { id: undefined, aktiv: true, benutzt: false, ...groesse })
  fuegtHinzu.value = false
}

const neuesMotiv = ref<{ id: string; url: string }>()
const motivUrl = computed(() =>
  neuesMotiv.value?.id === form.value?.motivId ? neuesMotiv.value?.url : data.value?.motivUrl
)
const laedt = ref(false)
async function hochladen(event: Event) {
  const feld = event.target as HTMLInputElement
  const datei = feld.files?.[0]
  if (!datei) return
  laedt.value = true
  try {
    const { id } = await handleUpload(datei)
    neuesMotiv.value = { id, url: URL.createObjectURL(datei) }
    form.value!.motivId = id
  } catch {
    toast.error('Das Bild konnte nicht hochgeladen werden.')
  } finally {
    laedt.value = false
    feld.value = ''
  }
}
</script>

<template>
  <Loading v-if="!form" />
  <ValidateForm
    v-else
    @submit="speichern()"
  >
    <div class="grid grid-cols-1 items-start gap-5 xl:grid-cols-detail">
      <div class="flex min-w-0 flex-col gap-5">
        <Card title="T-Shirts">
          <p
            v-if="!form.aktiv"
            class="mb-0 text-slate-600 dark:text-gray-400"
          >
            Bei dieser Veranstaltung gibt es keine T-Shirts.
          </p>
          <div
            v-else
            class="felder-zeile"
          >
            <BasicInput
              v-model="form.bezeichnung"
              class="ganze-zeile"
              label="Bezeichnung"
              required
            />
            <BasicDatepicker
              v-model="form.bestellschluss"
              label="Bestellschluss"
              required
              :enable-time-picker="false"
            />
            <GeldFeld
              v-model="form.preisVorbestellt"
              label="Preis mit der Anmeldung"
              :disabled="form.imBeitragEnthalten"
            />
            <GeldFeld
              v-model="form.preisVorOrt"
              label="Preis vor Ort"
            />
            <BasicTextArea
              v-model="form.text"
              class="ganze-zeile"
              label="Text im Anmeldeformular"
              :rows="2"
              :maxlength="1000"
            />
          </div>
        </Card>
        <Card
          v-if="form.aktiv"
          title="Größen"
        >
          <template #aside>
            <Button
              v-if="darfHier('einstellungen.bearbeiten')"
              color="outline"
              class="flex items-center"
              @click="fuegtHinzu = true"
            >
              <PlusIcon class="size-5" />
              <span>Größe hinzufügen</span>
            </Button>
          </template>
          <ul class="mb-0 flex list-none flex-wrap gap-2 pl-0">
            <li
              v-for="(groesse, index) in form.groessen"
              :key="groesse.name"
              class="flex items-center rounded-lg border"
              :class="
                groesse.aktiv
                  ? 'border-primary-700 bg-primary-100 dark:border-primary-600 dark:bg-primary-950'
                  : 'border-gray-300 dark:border-gray-700'
              "
            >
              <label class="mb-0 flex cursor-pointer items-center gap-2 px-3.5 py-2 font-normal">
                <input
                  v-model="groesse.aktiv"
                  type="checkbox"
                  class="size-4"
                />
                {{ groesse.name }}
              </label>
              <button
                v-if="!groesse.aktiv && !groesse.benutzt"
                type="button"
                class="pr-2.5 text-gray-600 hover:text-red-700 dark:text-gray-400 dark:hover:text-red-400"
                :aria-label="`Größe ${groesse.name} löschen`"
                title="Löschen"
                @click="form.groessen.splice(index, 1)"
              >
                <XMarkIcon class="size-4" />
              </button>
            </li>
          </ul>
        </Card>
      </div>

      <!-- In einer Spalte steht der Verkauf zuerst, weil er alles andere ein- und ausblendet -->
      <div class="flex min-w-0 flex-col gap-5 max-xl:contents">
        <Card
          title="Verkauf"
          description="Vorbestellte T-Shirts gehen in den Abrechnungslauf ein."
          class="max-xl:order-first"
        >
          <div class="flex flex-col gap-4">
            <BasicSwitch
              v-model="form.aktiv"
              label="T-Shirts anbieten"
              hinweis="Sonst verschwinden der Menüpunkt und die Frage im Formular"
            />
            <template v-if="form.aktiv">
              <BasicSwitch
                v-model="form.crewKostenlos"
                label="Für die Crew kostenlos"
              />
              <BasicSwitch
                v-model="form.imBeitragEnthalten"
                label="Im Teilnahmebeitrag enthalten"
              />
            </template>
          </div>
        </Card>
        <Card
          v-if="form.aktiv"
          title="Motiv"
        >
          <div class="flex h-[170px] items-center justify-center overflow-hidden rounded-xl bg-primary-900">
            <img
              v-if="motivUrl"
              :src="motivUrl"
              alt="Motiv auf dem T-Shirt"
              class="size-full object-contain"
            />
            <img
              v-else
              :src="logo"
              alt="Noch kein eigenes Motiv"
              class="max-h-28"
            />
          </div>
          <label
            class="mb-0 mt-3.5 flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-gray-200 px-4 py-[9px] font-medium leading-5 focus-within:ring-2 focus-within:ring-primary-700 focus-within:ring-offset-2 hover:bg-gray-50 dark:border-gray-700 dark:hover:bg-gray-800"
          >
            <ArrowUpTrayIcon class="size-5" />
            {{ laedt ? 'Lädt hoch' : motivUrl ? 'Bild austauschen' : 'Bild hochladen' }}
            <input
              type="file"
              class="sr-only"
              accept="image/png, image/jpeg, image/webp"
              :disabled="laedt"
              @change="hochladen"
            />
          </label>
        </Card>
      </div>
    </div>
    <SaveBar
      :dirty="dirty"
      :saving="isPending || laedt"
      @discard="reset"
    />
  </ValidateForm>
  <TshirtGroesseDialog
    v-if="fuegtHinzu && form"
    :vorhanden="form.groessen.map(({ name }) => name)"
    @close="fuegtHinzu = false"
    @neu="hinzufuegen"
  />
</template>
