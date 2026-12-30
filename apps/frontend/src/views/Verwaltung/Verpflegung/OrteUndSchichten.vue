<script setup lang="ts">
import { PlusIcon, TrashIcon } from '@heroicons/vue/24/outline'
import { computed, reactive, useId } from 'vue'

import { apiClient } from '@/api'
import BasicInput from '@/components/BasicInputs/BasicInput.vue'
import BasicInputNumber from '@/components/BasicInputs/BasicInputNumber.vue'
import BasicSwitch from '@/components/BasicInputs/BasicSwitch.vue'
import Zeitfeld from '@/components/BasicInputs/Zeitfeld.vue'
import Button from '@/components/UIComponents/Button.vue'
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
const neueSchicht = (type: Art) => form.schichten.push({ key: `neu-${naechster++}`, type, von: '', bis: '' })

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
        class="mb-1.5 hidden grid-cols-[minmax(0,1fr)_64px_minmax(0,1.2fr)_36px] gap-2 font-medium 2xl:grid"
        aria-hidden="true"
      >
        <span>Essensort <span class="text-danger-600">*</span></span>
        <span>Plätze <span class="text-danger-600">*</span></span>
        <span>Verantwortlich</span>
      </div>
      <div
        v-for="(ort, i) in form.orte"
        :key="ort.key"
        class="2xl:[&_label]:sr-only mb-3.5 grid grid-cols-[minmax(0,1fr)_76px_36px] items-end gap-2 sm:grid-cols-[minmax(0,1.1fr)_76px_minmax(0,1fr)_36px] 2xl:mb-2 2xl:grid-cols-[minmax(0,1fr)_64px_minmax(0,1.2fr)_36px]"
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
          class="mb-1.5 rounded-md p-2 text-slate-600 hover:text-red-700 dark:text-gray-400"
          :aria-label="`${ort.name || 'Essensort'} entfernen`"
          @click="entfernen(form.orte, ort.key)"
        >
          <TrashIcon class="size-5" />
        </button>
      </div>
      <Button
        color="secondary"
        class="flex items-center"
        @click="neuerOrt()"
      >
        <PlusIcon class="size-5" />
        <span>Essensort hinzufügen</span>
      </Button>
    </section>

    <section>
      <h3 class="mb-3 text-base font-semibold">Schichten</h3>
      <div
        v-for="art in arten"
        :key="art"
        class="grid items-start gap-x-3 border-t border-gray-200 py-3 dark:border-gray-700 sm:grid-cols-[110px_minmax(0,1fr)]"
        role="group"
        :aria-label="artNamen[art]"
      >
        <span class="font-medium leading-10">{{ artNamen[art] }}</span>
        <div class="flex flex-col gap-2">
          <div
            v-for="schicht in form.schichten.filter(({ type }) => type === art)"
            :key="schicht.key"
            class="flex items-center gap-2"
          >
            <label
              :for="`${id}-${schicht.key}-von`"
              class="sr-only"
              >{{ artNamen[art] }} von</label
            >
            <Zeitfeld
              :id="`${id}-${schicht.key}-von`"
              v-model="schicht.von"
              class="!w-[86px]"
              required
            />
            bis
            <label
              :for="`${id}-${schicht.key}-bis`"
              class="sr-only"
              >{{ artNamen[art] }} bis</label
            >
            <Zeitfeld
              :id="`${id}-${schicht.key}-bis`"
              v-model="schicht.bis"
              class="!w-[86px]"
              required
            />
            <button
              type="button"
              class="rounded-md p-2 text-slate-600 hover:text-red-700 dark:text-gray-400"
              :aria-label="`${artNamen[art]} ${schicht.von} entfernen`"
              @click="entfernen(form.schichten, schicht.key)"
            >
              <TrashIcon class="size-5" />
            </button>
          </div>
          <button
            type="button"
            class="flex items-center gap-1.5 self-start py-1.5 font-medium text-primary-700 hover:underline dark:text-primary-400"
            @click="neueSchicht(art)"
          >
            <PlusIcon class="size-4" />Schicht hinzufügen<span class="sr-only">, {{ artNamen[art] }}</span>
          </button>
        </div>
      </div>
    </section>

    <BasicSwitch
      v-model="form.warnen"
      label="Warnen, wenn eine Schicht mehr Personen als Plätze hat"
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
