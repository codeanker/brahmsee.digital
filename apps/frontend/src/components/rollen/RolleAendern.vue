<script setup lang="ts">
import { useMutation, useQuery } from '@tanstack/vue-query'
import { computed, ref } from 'vue'
import { toast } from 'vue-sonner'

import { apiClient } from '@/api'
import Button from '@/components/UIComponents/Button.vue'
import ConfirmDialog from '@/components/UIComponents/ConfirmDialog.vue'
import FormDialog from '@/components/UIComponents/FormDialog.vue'
import { errorMessage } from '@/composables/useVeranstaltungPatch'
import { alsTag } from '@/helpers/rollenzeitraum'
import type { RouterOutput } from '@codeanker/api'
import RechteKasten from './RechteKasten.vue'
import RollenAuswahl from './RollenAuswahl.vue'
import RollenZeitraum from './RollenZeitraum.vue'
import { useRollenAenderung } from './useRollenAenderung'

const { vergabe } = defineProps<{ vergabe: RouterOutput['rolle']['vergaben']['data'][number] }>()
const emit = defineEmits<{ close: [] }>()

const person = computed(() => vergabe.account.person)
const kennung = computed(() => ({ art: vergabe.art as 'rolle' | 'gliederung', id: vergabe.id }))
const ziel = computed(() =>
  vergabe.giltFuer.art === 'gliederung'
    ? { gliederungId: vergabe.giltFuer.id }
    : { veranstaltungId: vergabe.giltFuer.id ?? undefined }
)
const { data } = useQuery({
  queryKey: ['rolle', 'vergebbar', ziel],
  queryFn: () => apiClient.rolle.vergebbar.query(ziel.value),
})
// Ohne festes Ziel nennt der Server auch Rollen für Gliederungen, die hier nicht passen
const rollen = computed(() =>
  data.value?.filter(({ geltung }) => (geltung === 'GLIEDERUNG') === (vergabe.giltFuer.art === 'gliederung'))
)
const rolleId = ref(vergabe.rolle.id ?? undefined)
const rolle = computed(() => rollen.value?.find(({ id }) => id === rolleId.value))
const von = ref(vergabe.von)
const bis = ref(vergabe.bis)

const neuLaden = useRollenAenderung()
async function fertig(text: string) {
  toast.success(text)
  emit('close')
  await neuLaden()
}
const { mutate: speichern, isPending } = useMutation({
  mutationFn: () =>
    apiClient.rolle.vergabePatch.mutate({
      vergabe: kennung.value,
      rolleId: rolleId.value!,
      zeitraum: { von: alsTag(von.value), bis: alsTag(bis.value) },
    }),
  onSuccess: () => fertig('Rolle geändert'),
  onError: (error) => toast.error(errorMessage(error, 'Die Rolle konnte nicht geändert werden.')),
})
const { mutate: entziehen, isPending: entzieht } = useMutation({
  mutationFn: () => apiClient.rolle.vergabeRemove.mutate(kennung.value),
  onSuccess: () => fertig('Rolle entzogen'),
  onError: (error) => toast.error(errorMessage(error, 'Die Rolle konnte nicht entzogen werden.')),
})
</script>

<template>
  <FormDialog
    title="Rolle ändern"
    :description="`${person.firstname} ${person.lastname}, ${vergabe.giltFuer.name}`"
    :saving="isPending || entzieht"
    @submit="speichern()"
    @close="emit('close')"
  >
    <RollenAuswahl
      v-model="rolleId"
      :rollen="rollen"
    />
    <RollenZeitraum
      v-model:von="von"
      v-model:bis="bis"
    />
    <RechteKasten
      v-if="rolle"
      :rechte="rolle.rechte"
      :name="person.firstname"
    />
    <template #aktionen>
      <ConfirmDialog
        title="Rolle entziehen?"
        :description="`${person.firstname} ${person.lastname} hat die Rolle „${vergabe.rolle.name}“ für ${vergabe.giltFuer.name} danach nicht mehr.`"
        action="Entziehen"
        @confirm="entziehen()"
      >
        <Button
          color="danger-outline"
          class="mr-auto"
          :disabled="entzieht"
          >Entziehen</Button
        >
      </ConfirmDialog>
    </template>
  </FormDialog>
</template>
