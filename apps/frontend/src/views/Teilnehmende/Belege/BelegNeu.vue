<script setup lang="ts">
import { CameraIcon, CheckIcon } from '@heroicons/vue/24/outline'
import { useObjectUrl } from '@vueuse/core'
import { computed, onUnmounted, ref, useTemplateRef } from 'vue'
import { useRouter } from 'vue-router'

import BasicInput from '@/components/BasicInputs/BasicInput.vue'
import BasicSelect from '@/components/BasicInputs/BasicSelect.vue'
import GeldFeld from '@/components/BasicInputs/GeldFeld.vue'
import BelegAblage from '@/components/Belege/BelegAblage.vue'
import BelegBild from '@/components/Belege/BelegBild.vue'
import Button from '@/components/UIComponents/Button.vue'
import PageHeader from '@/components/UIComponents/PageHeader.vue'
import SchrittFuss from '@/components/UIComponents/SchrittFuss.vue'
import SchrittKopf from '@/components/UIComponents/SchrittKopf.vue'
import { useRouteTitle } from '@/composables/useRouteTitle'
import { useSpeichern } from '@/composables/useSpeichern'
import { legeBelegAb } from '../belegHochladen'
import BelegAufnahme from './BelegAufnahme.vue'
import { neueDatei, useEigeneBelege } from './useEigeneBelege'

/** Ein Foto genügt, alles andere lässt sich später ergänzen */
const { setTitle } = useRouteTitle()
setTitle('Neuer Beleg')

const router = useRouter()
const { veranstaltungen } = useEigeneBelege()

const datei = neueDatei
const url = useObjectUrl(datei)
onUnmounted(() => (neueDatei.value = undefined))
const ansicht = computed(() => ({ url: url.value ?? null, pdf: datei.value?.type === 'application/pdf', name: datei.value?.name }))
const aufnahme = useTemplateRef('aufnahme')

const offen = 'offen'
const form = ref({ notiz: '', betrag: null as number | null, veranstaltungId: offen })
const optionen = computed(() => [
  { value: offen, label: 'Noch offen' },
  ...veranstaltungen.value.map(({ id, name }) => ({ value: id, label: name })),
])

const { mutate: speichern, isPending } = useSpeichern(
  (_einreichen: boolean) => {
    const { notiz, betrag, veranstaltungId } = form.value
    return legeBelegAb(datei.value!, { notiz, betrag, veranstaltungId: veranstaltungId === offen ? null : veranstaltungId })
  },
  {
    laedt: [['finanzen', 'eigene']],
    erfolg: (_, einreichen) => (einreichen ? undefined : 'Beleg gespeichert'),
    fehler: 'Der Beleg konnte nicht gespeichert werden.',
    danach: ({ id }, einreichen) =>
      void router.replace(einreichen ? { name: 'Auslage einreichen', params: { belegId: id } } : { name: 'Meine Belege' }),
  }
)
const zurueck = () => router.push({ name: 'Meine Belege' })
</script>

<template>
  <div class="schritt-seite">
    <SchrittKopf
      class="mb-5"
      titel="Neuer Beleg"
      zurueck="Zurück zu meinen Belegen"
      @zurueck="zurueck"
    />
    <PageHeader
      class="max-md:hidden"
      title="Neuer Beleg"
      description="Das Foto reicht. Alles Weitere kannst du später ergänzen."
    />
    <BelegAblage
      v-if="!datei"
      class="max-w-3xl"
      titel="Beleg auswählen"
      text="Foto oder PDF, höchstens 20 MB"
      knopf="Datei auswählen"
      @dateien="([neu]) => (datei = neu)"
    />
    <template v-else>
      <div class="grid max-w-5xl grid-cols-1 items-start gap-5 md:grid-cols-2">
        <div class="relative">
          <BelegBild
            class="h-[270px] rounded-xl md:h-[420px]"
            :datei="ansicht"
          />
          <Button
            color="outline"
            class="absolute bottom-2.5 right-2.5 flex items-center"
            @click="aufnahme?.oeffnen()"
          >
            <CameraIcon class="size-5" />
            <span>Neu aufnehmen</span>
          </Button>
          <BelegAufnahme
            ref="aufnahme"
            @datei="(neu) => (datei = neu)"
          />
        </div>
        <div class="flex min-w-0 flex-col gap-4">
          <p class="mb-0 text-slate-600 dark:text-gray-400 md:hidden">Das Foto reicht. Alles Weitere kannst du später ergänzen.</p>
          <BasicInput
            v-model="form.notiz"
            label="Notiz (freiwillig)"
            placeholder="z.B. Material für das Vorbereitungstreffen"
            :maxlength="200"
          />
          <div class="grid grid-cols-2 gap-3">
            <GeldFeld
              v-model="form.betrag"
              label="Betrag (freiwillig)"
            />
            <BasicSelect
              v-model="form.veranstaltungId"
              class="min-w-0"
              label="Veranstaltung"
              :options="optionen"
            />
          </div>
          <div class="mt-2 flex flex-wrap gap-2 max-md:hidden">
            <Button
              class="flex items-center"
              :disabled="isPending"
              @click="speichern(false)"
            >
              <CheckIcon class="size-5" />
              <span>Speichern, später zuordnen</span>
            </Button>
            <Button
              color="secondary"
              :disabled="isPending"
              @click="speichern(true)"
              >Jetzt als Auslage einreichen</Button
            >
          </div>
        </div>
      </div>
      <SchrittFuss>
        <Button
          class="flex items-center"
          gross
          full
          :disabled="isPending"
          @click="speichern(false)"
        >
          <CheckIcon class="size-5" />
          <span>{{ isPending ? 'Lädt hoch …' : 'Speichern, später zuordnen' }}</span>
        </Button>
        <Button
          color="secondary"
          gross
          full
          :disabled="isPending"
          @click="speichern(true)"
          >Jetzt als Auslage einreichen</Button
        >
      </SchrittFuss>
    </template>
  </div>
</template>
