<script setup lang="ts">
import { DocumentDuplicateIcon, PlusIcon } from '@heroicons/vue/24/outline'
import { useMutation, useQuery } from '@tanstack/vue-query'
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import { toast } from 'vue-sonner'

import { apiClient } from '@/api'
import RolleVergeben from '@/components/rollen/RolleVergeben.vue'
import { useRollenAenderung } from '@/components/rollen/useRollenAenderung'
import VergabenTable from '@/components/rollen/VergabenTable.vue'
import Button from '@/components/UIComponents/Button.vue'
import ConfirmDialog from '@/components/UIComponents/ConfirmDialog.vue'
import PageHeader from '@/components/UIComponents/PageHeader.vue'
import { useAktiveVeranstaltung } from '@/composables/useAktiveVeranstaltung'
import { errorMessage } from '@/composables/useVeranstaltungPatch'
import { mehrzahl } from '@/helpers/mehrzahl'
import { dayjs } from '@codeanker/helpers'

const route = useRoute()
const veranstaltungId = computed(() => route.params.veranstaltungId as string)
const { veranstaltung, darfHier } = useAktiveVeranstaltung()
const bearbeiten = computed(() => darfHier('einstellungen.bearbeiten'))

const { data: personen } = useQuery({
  queryKey: ['rolle', 'vergaben', 'anzahl', veranstaltungId],
  queryFn: async () => {
    const { personen } = await apiClient.rolle.vergaben.query({
      ausschnitt: { veranstaltungId: veranstaltungId.value },
      table: { pagination: { pageIndex: 0, pageSize: 1 }, filter: {}, orderBy: [] },
    })
    return personen
  },
})
const beschreibung = computed(() => {
  if (personen.value === undefined) return ' '
  const wer = personen.value === 0 ? 'Noch niemand hat' : mehrzahl(personen.value, 'Person', 'Personen')
  return personen.value === 0
    ? `${wer} eine Rolle in dieser Veranstaltung. Was eine Rolle darf, legt ein System Admin fest.`
    : `${wer} mit einer Rolle in dieser Veranstaltung. Was eine Rolle darf, legt ein System Admin fest.`
})

const { data: vorlage } = useQuery({
  queryKey: ['rolle', 'teamVorlage', veranstaltungId],
  queryFn: () => apiClient.rolle.teamVorlage.query({ veranstaltungId: veranstaltungId.value }),
  enabled: bearbeiten,
})
const neuLaden = useRollenAenderung()
const { mutate: uebernehmen, isPending } = useMutation({
  mutationFn: () => apiClient.rolle.teamUebernehmen.mutate({ veranstaltungId: veranstaltungId.value }),
  onSuccess: async ({ uebernommen }) => {
    toast.success(`${mehrzahl(uebernommen, 'Person', 'Personen')} übernommen`)
    await neuLaden()
  },
  onError: (error) => toast.error(errorMessage(error, 'Das Team konnte nicht übernommen werden.')),
})

const hinzufuegen = ref(false)
</script>

<template>
  <PageHeader
    title="Team"
    :description="beschreibung"
  >
    <ConfirmDialog
      v-if="vorlage"
      :title="`Team aus „${vorlage.name}“ übernehmen?`"
      :description="`${mehrzahl(vorlage.personen, 'Person bekommt', 'Personen bekommen')} hier dieselben Rollen und eine E-Mail darüber. Befristungen verschieben sich auf den neuen Termin.`"
      action="Übernehmen"
      color="primary"
      @confirm="uebernehmen()"
    >
      <Button
        color="secondary"
        class="flex items-center"
        :disabled="isPending"
      >
        <DocumentDuplicateIcon class="size-5" />
        <span>Team aus {{ dayjs(vorlage.beginn).format('YYYY') }} übernehmen</span>
      </Button>
    </ConfirmDialog>
    <Button
      v-if="bearbeiten"
      class="flex items-center"
      @click="hinzufuegen = true"
    >
      <PlusIcon class="size-5" />
      <span>Person hinzufügen</span>
    </Button>
  </PageHeader>
  <VergabenTable
    :key="veranstaltungId"
    ansicht="team"
    :ausschnitt="{ veranstaltungId }"
  />
  <RolleVergeben
    v-if="hinzufuegen && veranstaltung"
    title="Person hinzufügen"
    :veranstaltung="veranstaltung"
    @close="hinzufuegen = false"
  />
</template>
