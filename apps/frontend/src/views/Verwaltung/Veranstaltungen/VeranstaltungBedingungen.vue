<script setup lang="ts">
import BedingungenFields from '@/components/forms/veranstaltung/BedingungenFields.vue'
import { toVeranstaltungForm } from '@/components/forms/veranstaltung/veranstaltungForm'
import SaveBar from '@/components/UIComponents/SaveBar.vue'
import { useAktiveVeranstaltung } from '@/composables/useAktiveVeranstaltung'
import { useFormDraft } from '@/composables/useFormDraft'
import { useVeranstaltungPatch } from '@/composables/useVeranstaltungPatch'
import { ValidateForm } from '@codeanker/validation'

const { veranstaltung } = useAktiveVeranstaltung()
const { form, dirty, reset } = useFormDraft(veranstaltung, toVeranstaltungForm)
const { mutate: patch, isPending } = useVeranstaltungPatch()

function save() {
  if (!form.value || !veranstaltung.value) return
  const { teilnahmeBedingungen, teilnahmeBedingungenPublic, datenschutz } = form.value
  patch({ id: veranstaltung.value.id, data: { teilnahmeBedingungen, teilnahmeBedingungenPublic, datenschutz } })
}
</script>

<template>
  <ValidateForm
    v-if="form"
    @submit="save"
  >
    <div class="flex max-w-[860px] flex-col gap-5">
      <BedingungenFields v-model="form" />
    </div>
    <SaveBar
      :dirty="dirty"
      :saving="isPending"
      @discard="reset"
    />
  </ValidateForm>
</template>
