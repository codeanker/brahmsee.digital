<script setup lang="ts">
import { PlusIcon, TrashIcon, XMarkIcon } from '@heroicons/vue/24/outline'
import { computed, nextTick, reactive, useId } from 'vue'

import { apiClient } from '@/api'
import BasicInput from '@/components/BasicInputs/BasicInput.vue'
import BasicInputNumber from '@/components/BasicInputs/BasicInputNumber.vue'
import BasicSwitch from '@/components/BasicInputs/BasicSwitch.vue'
import Zeitfeld from '@/components/BasicInputs/Zeitfeld.vue'
import FormSheet from '@/components/UIComponents/FormSheet.vue'
import { useSpeichern } from '@/composables/useSpeichern'
import { arten, artNamen, type Art, type Verpflegung } from './rechnen'

const { veranstaltungId, verpflegung } = defineProps<{ veranstaltungId: string; verpflegung: Verpflegung }>()
const emit = defineEmits<{ close: [] }>()

const id = useId()
let naechster = 0
type OrtFeld = { key: string; id?: string; name: string; plaetze?: number; verantwortlich: string }
type SchichtFeld = { key: string; id?: string; type: Art; von: string; bis: string }

const form = reactive({
  warnen: verpflegung.warnen,
  orte: verpflegung.orte.map((ort): OrtFeld => ({ ...ort, key: ort.id, verantwortlich: ort.verantwortlich ?? '' })),
  schichten: verpflegung.schichten.map((schicht): SchichtFeld => ({ ...schicht, key: schicht.id })),
})
const neuerOrt = () => form.orte.push({ key: `neu-${naechster++}`, name: '', plaetze: undefined, verantwortlich: '' })
if (form.orte.length === 0) neuerOrt()
async function neueSchicht(type: Art) {
  const key = `neu-${naechster++}`
  form.schichten.push({ key, type, von: '', bis: '' })
  await nextTick()
  document.getElementById(`${id}-${key}-von`)?.focus()
}

const entfernen = <T extends { key: string }>(liste: T[], key: string) =>
  liste.splice(
    liste.findIndex((eintrag) => eintrag.key === key),
    1
  )
/** Gelöschte Orte und Schichten nehmen ihre Zuordnungen mit */
const verlierenPlatz = computed(() => {
  const orte = new Set(form.orte.map(({ id }) => id))
  const schichten = new Set(form.schichten.map(({ id }) => id))
  return verpflegung.gruppen.filter(
    (gruppe) =>
      (gruppe.essensortId !== null && !orte.has(gruppe.essensortId)) ||
      Object.values(gruppe.schichten).some((schicht) => schicht !== null && !schichten.has(schicht))
  ).length
})

const { mutate: speichern, isPending } = useSpeichern(
  () =>
    apiClient.verpflegung.orteUndSchichten.mutate({
      veranstaltungId,
      warnen: form.warnen,
      orte: form.orte.map(({ id, name, plaetze, verantwortlich }) => ({
        id,
        name,
        plaetze: plaetze!,
        verantwortlich: verantwortlich || null,
      })),
      schichten: form.schichten.map(({ id, type, von, bis }) => ({ id, type, von, bis })),
    }),
  {
    laedt: [['verpflegung']],
    erfolg: 'Orte und Schichten gespeichert',
    fehler: 'Orte und Schichten konnten nicht gespeichert werden.',
    danach: () => emit('close'),
  }
)
</script>

<template>
  <FormSheet
    title="Orte und Schichten"
    description="Grundlage für die Essensplanung"
    :saving="isPending"
    @submit="speichern()"
    @close="emit('close')"
  >
    <section>
      <h3 class="mb-3 text-base font-semibold">Essensorte</h3>
      <div
        v-if="form.orte.length > 0"
        class="mb-1.5 hidden grid-cols-[minmax(0,1fr)_70px_minmax(0,1fr)_28px] gap-1.5 font-medium 2xl:grid"
        aria-hidden="true"
      >
        <span>Essensort <span class="text-danger-600">*</span></span>
        <span>Plätze <span class="text-danger-600">*</span></span>
        <span>Verantwortlich</span>
      </div>
      <div
        v-for="(ort, i) in form.orte"
        :key="ort.key"
        class="ort mb-3.5 grid grid-cols-[minmax(0,1fr)_70px_28px] items-end gap-1.5 sm:grid-cols-[minmax(0,1fr)_70px_minmax(0,1fr)_28px] 2xl:mb-1.5 2xl:[&_label]:sr-only"
      >
        <BasicInput
          v-model="ort.name"
          label="Essensort"
          placeholder="z.B. Speisesaal"
          :name="`Essensort ${i + 1}`"
          :maxlength="100"
          required
        />
        <BasicInputNumber
          v-model="ort.plaetze"
          label="Plätze"
          placeholder="100"
          :name="`Plätze ${i + 1}`"
          :min="1"
          :max="5000"
          required
        />
        <BasicInput
          v-model="ort.verantwortlich"
          class="max-sm:order-1 max-sm:col-span-2"
          label="Verantwortlich"
          placeholder="Name"
          :name="`Verantwortlich ${i + 1}`"
          :maxlength="100"
        />
        <button
          type="button"
          class="flex h-10 items-center justify-center rounded-md text-slate-600 hover:text-red-700 dark:text-gray-400"
          :aria-label="`${ort.name || 'Essensort'} entfernen`"
          @click="entfernen(form.orte, ort.key)"
        >
          <TrashIcon class="size-5" />
        </button>
      </div>
      <button
        type="button"
        class="flex items-center gap-1.5 py-1.5 font-medium text-primary-700 hover:underline dark:text-primary-400"
        @click="neuerOrt()"
      >
        <PlusIcon class="size-4" />Essensort hinzufügen
      </button>
    </section>

    <section>
      <h3 class="mb-3 text-base font-semibold">Schichten</h3>
      <div class="flex flex-col gap-[7px]">
        <div
          v-for="art in arten"
          :key="art"
          class="flex gap-2"
          role="group"
          :aria-label="artNamen[art]"
        >
          <span class="w-[90px] shrink-0 font-medium leading-[36px]">{{ artNamen[art] }}</span>
          <div class="flex min-w-0 grow flex-wrap items-center gap-1.5">
            <div
              v-for="schicht in form.schichten.filter(({ type }) => type === art)"
              :key="schicht.key"
              class="schicht flex h-9 items-center rounded-lg bg-gray-100 pl-1.5 focus-within:ring-1 focus-within:ring-primary-700 dark:bg-dark-secondary"
            >
              <label
                :for="`${id}-${schicht.key}-von`"
                class="sr-only"
                >{{ artNamen[art] }} von</label
              >
              <Zeitfeld
                :id="`${id}-${schicht.key}-von`"
                v-model="schicht.von"
                platzhalter="00:00"
                required
              />
              <span class="mx-0.5 leading-5">bis</span>
              <label
                :for="`${id}-${schicht.key}-bis`"
                class="sr-only"
                >{{ artNamen[art] }} bis</label
              >
              <Zeitfeld
                :id="`${id}-${schicht.key}-bis`"
                v-model="schicht.bis"
                platzhalter="00:00"
                required
              />
              <button
                type="button"
                class="flex h-9 w-[18px] items-center justify-center rounded-md text-slate-600 hover:text-red-700 dark:text-gray-400"
                :aria-label="`${artNamen[art]} ${schicht.von} entfernen`"
                @click="entfernen(form.schichten, schicht.key)"
              >
                <XMarkIcon class="size-3.5" />
              </button>
            </div>
            <button
              type="button"
              class="flex size-6 items-center justify-center rounded-md text-primary-700 hover:bg-primary-100 dark:text-primary-400 dark:hover:bg-primary-950"
              :aria-label="`Schicht hinzufügen, ${artNamen[art]}`"
              title="Schicht hinzufügen"
              @click="neueSchicht(art)"
            >
              <PlusIcon class="size-4" />
            </button>
          </div>
        </div>
      </div>
    </section>

    <BasicSwitch
      v-model="form.warnen"
      label="Bei zu vielen Personen warnen"
    />
    <p
      v-if="verlierenPlatz > 0"
      class="mb-0 text-red-700 dark:text-red-400"
      role="status"
    >
      {{ verlierenPlatz === 1 ? 'Eine Gliederung verliert' : `${verlierenPlatz} Gliederungen verlieren` }} beim Speichern ihren
      Essensort oder eine Schicht.
    </p>
  </FormSheet>
</template>

<style scoped>
/* Schmale Felder, damit eine Zeile in den Drawer passt */
.ort :deep(input) {
  padding-left: 10px !important;
  padding-right: 10px !important;
}
.schicht :deep(input) {
  width: 38px;
  border: 0 !important;
  background: transparent !important;
  padding: 0 !important;
  text-align: center;
  font-size: 14px !important;
}
</style>
