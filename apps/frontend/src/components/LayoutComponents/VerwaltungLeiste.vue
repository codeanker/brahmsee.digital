<script setup lang="ts">
import { Bars3Icon, CalendarDaysIcon, ClipboardDocumentCheckIcon, UsersIcon } from '@heroicons/vue/24/outline'
import { computed } from 'vue'
import { useRoute } from 'vue-router'

import { loggedInAccount } from '@/composables/useAuthentication'
import { useLeistenVeranstaltung } from '@/composables/useLeistenVeranstaltung'
import UntereLeiste, { type LeistenPunkt } from './UntereLeiste.vue'

const menueOffen = defineModel<boolean>('menueOffen', { required: true })

const route = useRoute()
const veranstaltung = useLeistenVeranstaltung()

const passt = (namen: string[]) => route.matched.some(({ name }) => namen.includes(String(name)))

const punkte = computed<LeistenPunkt[]>(() => {
  const start = { name: 'Start', icon: CalendarDaysIcon, to: { name: 'Dashboard' }, aktiv: passt(['Dashboard']) }
  const anmeldungen = {
    name: 'Anmeldungen',
    icon: UsersIcon,
    aktiv: passt([
      'Verwaltung Veranstaltung Anmeldungen',
      'Verwaltung Veranstaltung Anmeldung',
      'Ausschreibung Anmeldungen',
      'Ausschreibung Anmeldung',
    ]),
  }
  const anwesenheit = {
    name: 'Anwesenheit',
    icon: ClipboardDocumentCheckIcon,
    aktiv: passt(['Verwaltung Veranstaltung Anwesenheit', 'Ausschreibung Anwesenheit']),
  }
  if (!veranstaltung.value) return [start]

  if (loggedInAccount.value?.role !== 'ADMIN') {
    const unterveranstaltungId = veranstaltung.value.unterveranstaltungen[0]?.id
    if (!unterveranstaltungId) return [start]
    const params = { unterveranstaltungId }
    return [
      start,
      { ...anmeldungen, to: { name: 'Ausschreibung Anmeldungen', params } },
      { ...anwesenheit, to: { name: 'Ausschreibung Anwesenheit', params } },
    ]
  }

  const params = { veranstaltungId: veranstaltung.value.id }
  return [
    start,
    { ...anmeldungen, to: { name: 'Verwaltung Veranstaltung Anmeldungen', params } },
    { ...anwesenheit, to: { name: 'Verwaltung Veranstaltung Anwesenheit', params } },
  ]
})
</script>

<template>
  <UntereLeiste
    :punkte="punkte"
    :menue-offen="menueOffen"
  >
    <button
      type="button"
      class="leisten-punkt"
      aria-controls="menue"
      :aria-expanded="menueOffen"
      @click="menueOffen = !menueOffen"
    >
      <span>
        <Bars3Icon
          class="size-[22px]"
          aria-hidden="true"
        />
      </span>
      Menü
    </button>
  </UntereLeiste>
</template>
