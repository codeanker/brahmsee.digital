<script setup lang="ts">
import { kioskEinnahmen, zaehleGeld } from '@codeanker/api'
import { dayjs, formatCent } from '@codeanker/helpers'
import { computed, ref } from 'vue'

import { apiClient } from '@/api'
import BasicInput from '@/components/BasicInputs/BasicInput.vue'
import BasicSelect from '@/components/BasicInputs/BasicSelect.vue'
import BetragFeld from '@/components/BasicInputs/BetragFeld.vue'
import FormDialog from '@/components/UIComponents/FormDialog.vue'
import { useSpeichern } from '@/composables/useSpeichern'
import GeldZaehlen from './GeldZaehlen.vue'

/** Zählt die Kioskkasse am Ende eines Tages und bucht die Einnahmen */
const { veranstaltungId, tage, vorgabe } = defineProps<{
  veranstaltungId: string
  /** Tage ohne Abschluss, als YYYY-MM-DD */
  tage: string[]
  vorgabe: number
}>()
const emit = defineEmits<{ close: [] }>()

const datum = ref(tage.at(-1)!)
const stueck = ref<Record<string, number>>({})
const ausKasse = ref(0)
const wechselgeld = ref(vorgabe)
const gezaehltMit = ref('')
const gezaehlt = computed(() => zaehleGeld(stueck.value))
const einnahmen = computed(() => kioskEinnahmen({ gezaehlt: gezaehlt.value, ausKasse: ausKasse.value, wechselgeld: wechselgeld.value }))
const optionen = tage.map((tag) => ({ value: tag, label: dayjs(tag).format('dddd, D. MMMM') }))

const { mutate: speichern, isPending } = useSpeichern(
  () =>
    apiClient.finanzen.kioskAbschliessen.mutate({
      veranstaltungId,
      datum: new Date(datum.value),
      stueck: stueck.value,
      ausKasse: ausKasse.value,
      wechselgeld: wechselgeld.value,
      gezaehltMit: gezaehltMit.value,
    }),
  { laedt: [['finanzen']], erfolg: 'Tag abgeschlossen', fehler: 'Der Tag konnte nicht abgeschlossen werden.', danach: () => emit('close') }
)
const zeile = 'flex items-center justify-between gap-3 border-t border-gray-200 py-2.5 dark:border-gray-700'
</script>

<template>
  <FormDialog
    title="Tag abschließen"
    description="Kiosk"
    action="Abschließen"
    :saving="isPending"
    :disabled="einnahmen < 0"
    @submit="speichern()"
    @close="emit('close')"
  >
    <BasicSelect
      v-model="datum"
      label="Tag"
      :options="optionen"
      required
    />
    <GeldZaehlen v-model="stueck" />
    <div class="tabular-nums">
      <div :class="zeile">
        <span>Gezählt</span>
        <span class="font-semibold">{{ formatCent(gezaehlt) }}</span>
      </div>
      <div :class="zeile">
        <span>Aus der Kasse bezahlt</span>
        <BetragFeld
          v-model="ausKasse"
          label="Aus der Kasse bezahlt"
          breite="!w-[92px]"
          sofort
        />
      </div>
      <div :class="zeile">
        <span>Wechselgeld bleibt in der Kasse</span>
        <BetragFeld
          v-model="wechselgeld"
          label="Wechselgeld bleibt in der Kasse"
          breite="!w-[92px]"
          sofort
        />
      </div>
      <div
        :class="zeile"
        class="text-lg font-semibold"
        aria-live="polite"
      >
        <span>Einnahmen</span>
        <span :class="einnahmen < 0 ? 'text-red-700 dark:text-red-400' : 'text-primary-700 dark:text-primary-400'">{{
          formatCent(einnahmen)
        }}</span>
      </div>
    </div>
    <BasicInput
      v-model="gezaehltMit"
      label="Gezählt mit"
      placeholder="Zweite Person"
      :maxlength="100"
      required
    />
  </FormDialog>
</template>
