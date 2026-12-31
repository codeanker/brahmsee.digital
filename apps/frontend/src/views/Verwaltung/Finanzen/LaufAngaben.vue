<script setup lang="ts">
import { ValidateForm } from '@codeanker/validation'
import { computed, watch } from 'vue'

import { apiClient } from '@/api'
import BasicDatepicker from '@/components/BasicInputs/BasicDatepicker.vue'
import BasicInput from '@/components/BasicInputs/BasicInput.vue'
import BasicInputNumber from '@/components/BasicInputs/BasicInputNumber.vue'
import BasicSelect from '@/components/BasicInputs/BasicSelect.vue'
import Button from '@/components/UIComponents/Button.vue'
import Card from '@/components/UIComponents/Card.vue'
import { useFormDraft } from '@/composables/useFormDraft'
import { useSpeichern } from '@/composables/useSpeichern'
import { alsTag } from '@/helpers/rollenzeitraum'
import type { Lauf } from './useFinanzen'

/** Was das Rechnungsprogramm zu jeder Rechnung braucht */
const props = defineProps<{ lauf: Lauf; bearbeitbar: boolean }>()
/** Ungespeicherte Angaben würden beim Festschreiben fehlen */
const offen = defineModel<boolean>('offen', { required: true })

const { form, dirty, reset } = useFormDraft(
  computed(() => props.lauf),
  ({ empfaenger, rechnungsdatum, zahlungsziel, buchhaltungskonto, kostenstelle }) => ({
    empfaenger,
    rechnungsdatum: rechnungsdatum.toISOString().slice(0, 10),
    zahlungsziel,
    buchhaltungskonto: buchhaltungskonto ?? '',
    kostenstelle: kostenstelle ?? '',
  })
)
const datum = computed({
  get: () => form.value && new Date(`${form.value.rechnungsdatum}T12:00`),
  set: (neu: Date | undefined) => {
    if (form.value && neu) form.value.rechnungsdatum = alsTag(neu)!.toISOString().slice(0, 10)
  },
})
const { mutate: speichern, isPending } = useSpeichern(
  () =>
    apiClient.abrechnung.angabenPatch.mutate({
      ...form.value!,
      id: props.lauf.id,
      zahlungsziel: form.value!.zahlungsziel ?? 0,
      rechnungsdatum: new Date(form.value!.rechnungsdatum),
    }),
  { laedt: [['abrechnung']], erfolg: 'Angaben gespeichert', fehler: 'Die Angaben konnten nicht gespeichert werden.', danach: reset }
)
watch(dirty, (neu) => (offen.value = neu), { immediate: true })
</script>

<template>
  <Card title="Angaben für den Export">
    <ValidateForm
      v-if="form"
      @submit="speichern()"
    >
      <fieldset
        class="flex flex-col gap-3.5"
        :disabled="!bearbeitbar"
      >
        <BasicSelect
          v-model="form.empfaenger"
          label="Empfänger der Rechnungen"
          :hinweis="form.empfaenger === 'GLIEDERUNG' ? 'oder jede teilnehmende Person einzeln' : 'oder eine Rechnung je Gliederung'"
          :options="[
            { value: 'GLIEDERUNG', label: 'Gliederungen' },
            { value: 'PERSON', label: 'Teilnehmende einzeln' },
          ]"
          :disabled="!bearbeitbar"
        />
        <div class="felder-zeile">
          <BasicDatepicker
            v-model="datum"
            label="Rechnungsdatum"
            text-input
            required
            :enable-time-picker="false"
          />
          <BasicInputNumber
            v-model="form.zahlungsziel"
            label="Zahlungsziel"
            suffix=" Tage"
            :min="0"
            :max="365"
          />
          <BasicInput
            v-model="form.buchhaltungskonto"
            label="Buchhaltungskonto"
            breite="betrag"
            placeholder="Nummer"
            :maxlength="20"
          />
          <BasicInput
            v-model="form.kostenstelle"
            label="Kostenstelle"
            breite="betrag"
            placeholder="Nummer"
            :maxlength="20"
          />
        </div>
        <div
          v-if="dirty"
          class="flex flex-wrap justify-end gap-2"
        >
          <Button
            color="outline"
            @click="reset"
            >Verwerfen</Button
          >
          <Button
            type="submit"
            :disabled="isPending"
            >Speichern</Button
          >
        </div>
      </fieldset>
    </ValidateForm>
  </Card>
</template>
